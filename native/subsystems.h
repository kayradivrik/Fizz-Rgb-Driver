#ifndef SHOOTER3_SUBSYSTEMS_H
#define SHOOTER3_SUBSYSTEMS_H

#define COBJMACROS
#define INITGUID
#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>

/* ---- External clock & running flag from engine.c ---- */
extern volatile int g_running;
extern double now_sec(void);

/* =========================================================================
 * 1. WASAPI SYSTEM AUDIO LOOPBACK (Zero-Mic, Real System Audio Visualizer)
 * ========================================================================= */
static volatile int g_audioWanted = 0;
static volatile float g_audioSens = 1.5f;
static float g_audioLevels[14] = {0};
static volatile float g_audioPeak = 0.0f;
static volatile int g_audioActive = 0;

static DWORD WINAPI wasapi_thread_proc(LPVOID param) {
    (void)param;
    CoInitializeEx(NULL, COINIT_MULTITHREADED);

    while (g_running) {
        if (!g_audioWanted) {
            g_audioActive = 0;
            for (int i = 0; i < 14; i++) g_audioLevels[i] *= 0.8f;
            g_audioPeak *= 0.8f;
            Sleep(120);
            continue;
        }

        IMMDeviceEnumerator *en = NULL;
        IMMDevice *dev = NULL;
        IAudioClient *client = NULL;
        IAudioCaptureClient *cap = NULL;
        WAVEFORMATEX *pwfx = NULL;

        HRESULT hr = CoCreateInstance(&CLSID_MMDeviceEnumerator, NULL, CLSCTX_ALL, &IID_IMMDeviceEnumerator, (void**)&en);
        if (SUCCEEDED(hr) && en) {
            hr = IMMDeviceEnumerator_GetDefaultAudioEndpoint(en, eRender, eConsole, &dev);
        }
        if (SUCCEEDED(hr) && dev) {
            hr = IMMDevice_Activate(dev, &IID_IAudioClient, CLSCTX_ALL, NULL, (void**)&client);
        }
        if (SUCCEEDED(hr) && client) {
            hr = IAudioClient_GetMixFormat(client, &pwfx);
        }
        if (SUCCEEDED(hr) && client && pwfx) {
            hr = IAudioClient_Initialize(client, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, 500000, 0, pwfx, NULL);
        }
        if (SUCCEEDED(hr) && client) {
            hr = IAudioClient_GetService(client, &IID_IAudioCaptureClient, (void**)&cap);
        }
        if (SUCCEEDED(hr) && client && cap) {
            hr = IAudioClient_Start(client);
        }

        if (SUCCEEDED(hr) && cap && pwfx) {
            g_audioActive = 1;
            int channels = pwfx->nChannels > 0 ? pwfx->nChannels : 2;
            int isFloat = (pwfx->wFormatTag == WAVE_FORMAT_IEEE_FLOAT ||
                          (pwfx->wFormatTag == WAVE_FORMAT_EXTENSIBLE && pwfx->wBitsPerSample == 32));
            int is16 = (pwfx->wBitsPerSample == 16);

            while (g_running && g_audioWanted) {
                UINT32 pktLen = 0;
                hr = IAudioCaptureClient_GetNextPacketSize(cap, &pktLen);
                if (FAILED(hr)) break;

                if (pktLen == 0) {
                    /* Smooth decay during silence */
                    for (int i = 0; i < 14; i++) g_audioLevels[i] *= 0.88f;
                    g_audioPeak *= 0.88f;
                    Sleep(12);
                    continue;
                }

                while (pktLen > 0 && g_running && g_audioWanted) {
                    BYTE *data = NULL;
                    UINT32 numFrames = 0;
                    DWORD flags = 0;
                    hr = IAudioCaptureClient_GetBuffer(cap, &data, &numFrames, &flags, NULL, NULL);
                    if (FAILED(hr)) break;

                    if ((flags & AUDCLNT_BUFFERFLAGS_SILENT) || !data || numFrames < 14) {
                        for (int i = 0; i < 14; i++) g_audioLevels[i] *= 0.86f;
                        g_audioPeak *= 0.86f;
                    } else {
                        /* Split frames into 14 spectral-like sub-windows + simple high/low weighting */
                        float sens = g_audioSens;
                        float totalEnergy = 0.0f;
                        UINT32 chunk = numFrames / 14;
                        if (chunk < 1) chunk = 1;

                        /* Also compute basic 3-band DFT-ish energy across 14 frequency bins using Goertzel-like cosines */
                        for (int b = 0; b < 14; b++) {
                            float acc = 0.0f;
                            float re = 0.0f, im = 0.0f;
                            /* Normalized frequency from low bass (col 0) to treble (col 13) */
                            float freq = 0.015f * powf(1.38f, (float)b);
                            UINT32 step = numFrames > 256 ? (numFrames / 256) : 1;
                            int count = 0;
                            for (UINT32 f = 0; f < numFrames; f += step) {
                                float sample = 0.0f;
                                if (isFloat) {
                                    const float *fp = (const float*)data;
                                    sample = fp[f * channels];
                                    if (channels > 1) sample = 0.5f * (sample + fp[f * channels + 1]);
                                } else if (is16) {
                                    const short *sp = (const short*)data;
                                    sample = sp[f * channels] / 32768.0f;
                                }
                                float ang = freq * (float)f;
                                re += sample * cosf(ang);
                                im += sample * sinf(ang);
                                acc += fabsf(sample);
                                count++;
                            }
                            float mag = (count > 0) ? (sqrtf(re * re + im * im) / (float)count) : 0.0f;
                            float avgAbs = (count > 0) ? (acc / (float)count) : 0.0f;
                            /* Blend spectral magnitude with RMS energy for lively visual response */
                            float combined = (mag * 3.8f + avgAbs * 0.65f) * sens;
                            float val = log10f(1.0f + combined * 12.0f) * 0.95f;
                            if (val > 1.0f) val = 1.0f;
                            if (val < 0.0f) val = 0.0f;
                            g_audioLevels[b] = (val > g_audioLevels[b]) ? val : (g_audioLevels[b] * 0.78f + val * 0.22f);
                            totalEnergy += avgAbs;
                        }
                        float pk = log10f(1.0f + (totalEnergy / 14.0f) * 24.0f * sens);
                        if (pk > 1.0f) pk = 1.0f;
                        g_audioPeak = (pk > g_audioPeak) ? pk : (g_audioPeak * 0.82f + pk * 0.18f);
                    }

                    IAudioCaptureClient_ReleaseBuffer(cap, numFrames);
                    hr = IAudioCaptureClient_GetNextPacketSize(cap, &pktLen);
                    if (FAILED(hr)) break;
                }
            }
            IAudioClient_Stop(client);
        }

        if (pwfx) CoTaskMemFree(pwfx);
        if (cap) IAudioCaptureClient_Release(cap);
        if (client) IAudioClient_Release(client);
        if (dev) IMMDevice_Release(dev);
        if (en) IMMDeviceEnumerator_Release(en);
        g_audioActive = 0;
        Sleep(400);
    }

    CoUninitialize();
    return 0;
}

/* =========================================================================
 * 2. GDI32 SCREEN AMBILIGHT CAPTURE (14x5 grid, <0.4ms/frame)
 * ========================================================================= */
static float g_ambiRgb[5][14][3] = {{{0}}};
static HDC g_ambiMemDC = NULL;
static HBITMAP g_ambiBmp = NULL;
static unsigned char *g_ambiBits = NULL;

static void ambilight_capture_frame(void) {
    HDC screenDC = GetDC(NULL);
    if (!screenDC) return;
    int sw = GetSystemMetrics(SM_CXSCREEN);
    int sh = GetSystemMetrics(SM_CYSCREEN);
    if (sw <= 0 || sh <= 0) { ReleaseDC(NULL, screenDC); return; }

    if (!g_ambiMemDC) {
        g_ambiMemDC = CreateCompatibleDC(screenDC);
        BITMAPINFO bmi;
        ZeroMemory(&bmi, sizeof(bmi));
        bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        bmi.bmiHeader.biWidth = 14;
        bmi.bmiHeader.biHeight = -5; /* top-down */
        bmi.bmiHeader.biPlanes = 1;
        bmi.bmiHeader.biBitCount = 32;
        bmi.bmiHeader.biCompression = BI_RGB;
        g_ambiBmp = CreateDIBSection(screenDC, &bmi, DIB_RGB_COLORS, (void**)&g_ambiBits, NULL, 0);
        if (g_ambiBmp) SelectObject(g_ambiMemDC, g_ambiBmp);
    }

    if (g_ambiMemDC && g_ambiBits) {
        SetStretchBltMode(g_ambiMemDC, HALFTONE);
        StretchBlt(g_ambiMemDC, 0, 0, 14, 5, screenDC, 0, 0, sw, sh, SRCCOPY);
        GdiFlush();

        for (int y = 0; y < 5; y++) {
            for (int x = 0; x < 14; x++) {
                int idx = (y * 14 + x) * 4;
                float b = (float)g_ambiBits[idx + 0];
                float g = (float)g_ambiBits[idx + 1];
                float r = (float)g_ambiBits[idx + 2];
                /* Subtle vivid saturation boost so keyboard RGB pops */
                float avg = (r + g + b) / 3.0f;
                r = avg + (r - avg) * 1.38f;
                g = avg + (g - avg) * 1.38f;
                b = avg + (b - avg) * 1.38f;
                if (r < 0) r = 0; else if (r > 255) r = 255;
                if (g < 0) g = 0; else if (g > 255) g = 255;
                if (b < 0) b = 0; else if (b > 255) b = 255;
                /* Temporal exponential smoothing */
                g_ambiRgb[y][x][0] = g_ambiRgb[y][x][0] * 0.62f + r * 0.38f;
                g_ambiRgb[y][x][1] = g_ambiRgb[y][x][1] * 0.62f + g * 0.38f;
                g_ambiRgb[y][x][2] = g_ambiRgb[y][x][2] * 0.62f + b * 0.38f;
            }
        }
    }
    ReleaseDC(NULL, screenDC);
}

static void ambilight_cleanup(void) {
    if (g_ambiBmp) { DeleteObject(g_ambiBmp); g_ambiBmp = NULL; }
    if (g_ambiMemDC) { DeleteDC(g_ambiMemDC); g_ambiMemDC = NULL; }
    g_ambiBits = NULL;
}

/* =========================================================================
 * 3. RAW INPUT HIGH-RATE MOUSE TELEMETRY (Up to 8000Hz + Click Debounce + DPI)
 * ========================================================================= */
#define MOUSE_PKT_HIST 2048
static CRITICAL_SECTION g_mouseLock;
static double g_mouseTimes[MOUSE_PKT_HIST];
static int g_mouseHead = 0;
static int g_mouseCount = 0;
static double g_mousePeakHz = 0.0;
static double g_mouseMinMs = 999.0;
static unsigned int g_mouseButtons = 0; /* bit0=L, bit1=R, bit2=M, bit3=X1, bit4=X2 */
static unsigned int g_mouseClicks = 0;
static double g_lastLmbTime = 0.0;
static double g_lastClickGapMs = 0.0;
static double g_minClickGapMs = 9999.0;
static unsigned int g_doubleClickWarn = 0;
static long long g_mouseCountsX = 0;
static long long g_mouseCountsY = 0;
static double g_mouseTotalDist = 0.0;
static int g_mouseWheelDelta = 0;
static HWND g_mouseHwnd = NULL;
static HHOOK g_mouseHook = NULL;

/* Mouse button remapping with native event suppression (WH_MOUSE_LL):
 * Slot 0 = X1 (Back side button), Slot 1 = X2 (Forward side button), Slot 2 = MMB (Middle click)
 * actionType: 0=default (pass through), 1=key/combo (True Hold Push-to-Talk!), 3=media, 4=macro, 5=launch, 6=block/disable only */
typedef struct {
    int actionType;
    int vk1, vk2, vk3;
    int macroId;
    char launchTarget[260];
} MouseBtnBind;

static MouseBtnBind g_mouseBinds[3];

/* Forward declarations implemented in engine.c */
extern void engine_send_key_vk(int vk, int down);
extern void engine_trigger_macro(int macroId);

static void exec_mouse_bind_action(const MouseBtnBind *b, int down) {
    if (b->actionType == 1 || b->actionType == 3) {
        if (down) {
            if (b->vk3 > 0) engine_send_key_vk(b->vk3, 1);
            if (b->vk2 > 0) engine_send_key_vk(b->vk2, 1);
            if (b->vk1 > 0) engine_send_key_vk(b->vk1, 1);
        } else {
            if (b->vk1 > 0) engine_send_key_vk(b->vk1, 0);
            if (b->vk2 > 0) engine_send_key_vk(b->vk2, 0);
            if (b->vk3 > 0) engine_send_key_vk(b->vk3, 0);
        }
    } else if (b->actionType == 4 && down) {
        engine_trigger_macro(b->macroId);
    } else if (b->actionType == 5 && down) {
        if (b->launchTarget[0] != '\0') {
            ShellExecuteA(NULL, "open", b->launchTarget, NULL, NULL, SW_SHOWNORMAL);
        }
    }
    /* actionType == 6: purely suppress/swallow native event */
}

static LRESULT CALLBACK ll_mouse_proc(int nCode, WPARAM wParam, LPARAM lParam) {
    if (nCode == HC_ACTION) {
        const MSLLHOOKSTRUCT *ms = (const MSLLHOOKSTRUCT*)lParam;
        if (!(ms->flags & LLMHF_INJECTED)) {
            int bindSlot = -1;
            int isDown = 0;
            if (wParam == WM_XBUTTONDOWN || wParam == WM_XBUTTONUP) {
                WORD xbtn = HIWORD(ms->mouseData);
                if (xbtn == XBUTTON1) bindSlot = 0;
                else if (xbtn == XBUTTON2) bindSlot = 1;
                isDown = (wParam == WM_XBUTTONDOWN) ? 1 : 0;
            } else if (wParam == WM_MBUTTONDOWN || wParam == WM_MBUTTONUP) {
                bindSlot = 2;
                isDown = (wParam == WM_MBUTTONDOWN) ? 1 : 0;
            }

            if (bindSlot >= 0) {
                EnterCriticalSection(&g_mouseLock);
                MouseBtnBind b = g_mouseBinds[bindSlot];
                LeaveCriticalSection(&g_mouseLock);
                if (b.actionType != 0) {
                    exec_mouse_bind_action(&b, isDown);
                    return 1; /* SWALLOW native XBUTTON/MMB so browser NEVER navigates back/forward! */
                }
            }
        }
    }
    return CallNextHookEx(g_mouseHook, nCode, wParam, lParam);
}

static void mouse_reset_stats(void) {
    EnterCriticalSection(&g_mouseLock);
    g_mouseHead = 0;
    g_mouseCount = 0;
    g_mousePeakHz = 0.0;
    g_mouseMinMs = 999.0;
    g_mouseClicks = 0;
    g_lastLmbTime = 0.0;
    g_lastClickGapMs = 0.0;
    g_minClickGapMs = 9999.0;
    g_doubleClickWarn = 0;
    g_mouseCountsX = 0;
    g_mouseCountsY = 0;
    g_mouseTotalDist = 0.0;
    LeaveCriticalSection(&g_mouseLock);
}

static LRESULT CALLBACK mouse_wnd_proc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    if (msg == WM_INPUT) {
        UINT dwSize = sizeof(RAWINPUT);
        RAWINPUT raw;
        if (GetRawInputData((HRAWINPUT)lParam, RID_INPUT, &raw, &dwSize, sizeof(RAWINPUTHEADER)) != (UINT)-1) {
            if (raw.header.dwType == RIM_TYPEMOUSE) {
                double tNow = now_sec();
                const RAWMOUSE *rm = &raw.data.mouse;
                EnterCriticalSection(&g_mouseLock);

                if (rm->lLastX != 0 || rm->lLastY != 0) {
                    if (g_mouseCount > 0) {
                        int prev = (g_mouseHead - 1 + MOUSE_PKT_HIST) % MOUSE_PKT_HIST;
                        double ivMs = (tNow - g_mouseTimes[prev]) * 1000.0;
                        if (ivMs >= 0.08 && ivMs < g_mouseMinMs) g_mouseMinMs = ivMs;
                    }
                    g_mouseTimes[g_mouseHead] = tNow;
                    g_mouseHead = (g_mouseHead + 1) % MOUSE_PKT_HIST;
                    if (g_mouseCount < MOUSE_PKT_HIST) g_mouseCount++;

                    g_mouseCountsX += rm->lLastX;
                    g_mouseCountsY += rm->lLastY;
                    g_mouseTotalDist += sqrt((double)rm->lLastX * rm->lLastX + (double)rm->lLastY * rm->lLastY);
                }

                USHORT bf = rm->usButtonFlags;
                if (bf & RI_MOUSE_LEFT_BUTTON_DOWN) {
                    g_mouseButtons |= 1;
                    g_mouseClicks++;
                    if (g_lastLmbTime > 0.0) {
                        double gap = (tNow - g_lastLmbTime) * 1000.0;
                        g_lastClickGapMs = gap;
                        if (gap > 0.5 && gap < g_minClickGapMs) g_minClickGapMs = gap;
                        if (gap > 0.5 && gap < 55.0) g_doubleClickWarn++;
                    }
                    g_lastLmbTime = tNow;
                }
                if (bf & RI_MOUSE_LEFT_BUTTON_UP)   g_mouseButtons &= ~1U;
                if (bf & RI_MOUSE_RIGHT_BUTTON_DOWN) { g_mouseButtons |= 2; g_mouseClicks++; }
                if (bf & RI_MOUSE_RIGHT_BUTTON_UP)   g_mouseButtons &= ~2U;
                if (bf & RI_MOUSE_MIDDLE_BUTTON_DOWN){ g_mouseButtons |= 4; g_mouseClicks++; }
                if (bf & RI_MOUSE_MIDDLE_BUTTON_UP)  g_mouseButtons &= ~4U;
                if (bf & RI_MOUSE_BUTTON_4_DOWN)     { g_mouseButtons |= 8; g_mouseClicks++; }
                if (bf & RI_MOUSE_BUTTON_4_UP)       g_mouseButtons &= ~8U;
                if (bf & RI_MOUSE_BUTTON_5_DOWN)     { g_mouseButtons |= 16; g_mouseClicks++; }
                if (bf & RI_MOUSE_BUTTON_5_UP)       g_mouseButtons &= ~16U;
                if (bf & RI_MOUSE_WHEEL)             g_mouseWheelDelta += (SHORT)rm->usButtonData;

                LeaveCriticalSection(&g_mouseLock);
            }
        }
        return 0;
    }
    return DefWindowProcA(hwnd, msg, wParam, lParam);
}

static DWORD WINAPI mouse_thread_proc(LPVOID param) {
    (void)param;
    WNDCLASSA wc;
    ZeroMemory(&wc, sizeof(wc));
    wc.lpfnWndProc = mouse_wnd_proc;
    wc.hInstance = GetModuleHandleA(NULL);
    wc.lpszClassName = "GearStudioRawMouseSink";
    RegisterClassA(&wc);

    g_mouseHwnd = CreateWindowA(wc.lpszClassName, "", 0, 0, 0, 0, 0, HWND_MESSAGE, NULL, wc.hInstance, NULL);
    if (g_mouseHwnd) {
        RAWINPUTDEVICE rid;
        rid.usUsagePage = 0x01;
        rid.usUsage = 0x02; /* Mouse */
        rid.dwFlags = RIDEV_INPUTSINK;
        rid.hwndTarget = g_mouseHwnd;
        RegisterRawInputDevices(&rid, 1, sizeof(rid));

        g_mouseHook = SetWindowsHookExA(WH_MOUSE_LL, ll_mouse_proc, wc.hInstance, 0);

        MSG msg;
        while (g_running && GetMessageA(&msg, NULL, 0, 0) > 0) {
            TranslateMessage(&msg);
            DispatchMessageA(&msg);
        }
        if (g_mouseHook) { UnhookWindowsHookEx(g_mouseHook); g_mouseHook = NULL; }
        DestroyWindow(g_mouseHwnd);
        g_mouseHwnd = NULL;
    }
    return 0;
}

typedef struct {
    double hz, peakHz, avgMs, minMs;
    unsigned int buttons, clicks, doubleClickWarn;
    double lastClickGapMs, minClickGapMs;
    long long countsX, countsY;
    double totalDist;
    int wheelDelta;
} MouseSnapshot;

static void mouse_get_snapshot(double tNow, MouseSnapshot *out) {
    ZeroMemory(out, sizeof(*out));
    EnterCriticalSection(&g_mouseLock);
    int inWin = 0;
    double oldest = tNow, newest = 0.0;
    for (int i = 0; i < g_mouseCount; i++) {
        int idx = (g_mouseHead - 1 - i + MOUSE_PKT_HIST) % MOUSE_PKT_HIST;
        double pt = g_mouseTimes[idx];
        if (tNow - pt <= 0.35) {
            inWin++;
            if (pt < oldest) oldest = pt;
            if (pt > newest) newest = pt;
        } else break;
    }
    if (inWin >= 3 && (newest - oldest) > 0.005) {
        out->hz = (double)(inWin - 1) / (newest - oldest);
        if (out->hz > 8500.0) out->hz = 8000.0;
        out->avgMs = 1000.0 / out->hz;
        if (out->hz > g_mousePeakHz) g_mousePeakHz = out->hz;
    }
    out->peakHz = g_mousePeakHz;
    out->minMs = (g_mouseMinMs < 900.0) ? g_mouseMinMs : 0.0;
    out->buttons = g_mouseButtons;
    out->clicks = g_mouseClicks;
    out->doubleClickWarn = g_doubleClickWarn;
    out->lastClickGapMs = g_lastClickGapMs;
    out->minClickGapMs = (g_minClickGapMs < 9000.0) ? g_minClickGapMs : 0.0;
    out->countsX = g_mouseCountsX;
    out->countsY = g_mouseCountsY;
    out->totalDist = g_mouseTotalDist;
    out->wheelDelta = g_mouseWheelDelta;
    g_mouseWheelDelta = 0;
    LeaveCriticalSection(&g_mouseLock);
}

/* =========================================================================
 * 4. FOREGROUND GAME / PROCESS DETECTOR
 * ========================================================================= */
static void get_foreground_exe(char *outBuf, size_t bufLen) {
    outBuf[0] = '\0';
    HWND fg = GetForegroundWindow();
    if (!fg) return;
    DWORD pid = 0;
    GetWindowThreadProcessId(fg, &pid);
    if (!pid) return;
    HANDLE hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!hProc) return;
    char fullPath[512];
    DWORD sz = sizeof(fullPath);
    if (QueryFullProcessImageNameA(hProc, 0, fullPath, &sz)) {
        const char *slash = strrchr(fullPath, '\\');
        const char *base = slash ? (slash + 1) : fullPath;
        strncpy(outBuf, base, bufLen - 1);
        outBuf[bufLen - 1] = '\0';
    }
    CloseHandle(hProc);
}

#endif
