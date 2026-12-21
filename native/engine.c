#define _CRT_SECURE_NO_WARNINGS
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <mmsystem.h>
#include <shellapi.h>
#include <setupapi.h>
#include <hidsdi.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

/* ---- XInput definitions ---- */
typedef struct {
    WORD  wButtons;
    BYTE  bLeftTrigger;
    BYTE  bRightTrigger;
    SHORT sThumbLX;
    SHORT sThumbLY;
    SHORT sThumbRX;
    SHORT sThumbRY;
} MY_XINPUT_GAMEPAD;

typedef struct {
    DWORD dwPacketNumber;
    MY_XINPUT_GAMEPAD Gamepad;
} MY_XINPUT_STATE;

typedef struct {
    WORD wLeftMotorSpeed;
    WORD wRightMotorSpeed;
} MY_XINPUT_VIBRATION;

typedef DWORD (WINAPI *PFN_XInputGetState)(DWORD, MY_XINPUT_STATE*);
typedef DWORD (WINAPI *PFN_XInputSetState)(DWORD, MY_XINPUT_VIBRATION*);

static PFN_XInputGetState pXInputGetState = NULL;
static PFN_XInputSetState pXInputSetState = NULL;

#define XBTN_DPAD_UP        0x0001
#define XBTN_DPAD_DOWN      0x0002
#define XBTN_DPAD_LEFT      0x0004
#define XBTN_DPAD_RIGHT     0x0008
#define XBTN_START          0x0010
#define XBTN_BACK           0x0020
#define XBTN_LEFT_THUMB     0x0040
#define XBTN_RIGHT_THUMB    0x0080
#define XBTN_LEFT_SHOULDER  0x0100
#define XBTN_RIGHT_SHOULDER 0x0200
#define XBTN_A              0x1000
#define XBTN_B              0x2000
#define XBTN_X              0x4000
#define XBTN_Y              0x8000

static const WORD BTN_MASKS[14] = {
    XBTN_DPAD_UP, XBTN_DPAD_DOWN, XBTN_DPAD_LEFT, XBTN_DPAD_RIGHT,
    XBTN_START, XBTN_BACK, XBTN_LEFT_THUMB, XBTN_RIGHT_THUMB,
    XBTN_LEFT_SHOULDER, XBTN_RIGHT_SHOULDER,
    XBTN_A, XBTN_B, XBTN_X, XBTN_Y
};

/* ---- Redragon K617 Fizz 61-Key Geometry (exact match to k617_driver.py) ---- */
#define K617_KEYS 61
#define K617_PKT_LEN 382
#define SINODRAGON_LEDS 96

static const int K617_LED_POS[K617_KEYS] = {
    0, 7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79,
    2, 8, 14, 20, 26, 32, 38, 44, 50, 56, 62, 68, 74, 80,
    3, 9, 15, 21, 27, 33, 39, 45, 51, 57, 63, 69, 81,
    4, 10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 82,
    5, 11, 17, 35, 53, 59, 65, 71
};

static const float K617_COL[K617_KEYS] = {
    0.0f,1.0f,2.0f,3.0f,4.0f,5.0f,6.0f,7.0f,8.0f,9.0f,10.0f,11.0f,12.0f,13.0f,
    0.0f,1.5f,2.5f,3.5f,4.5f,5.5f,6.5f,7.5f,8.5f,9.5f,10.5f,11.5f,12.5f,13.5f,
    0.0f,1.75f,2.75f,3.75f,4.75f,5.75f,6.75f,7.75f,8.75f,9.75f,10.75f,11.75f,12.75f,
    0.0f,2.25f,3.25f,4.25f,5.25f,6.25f,7.25f,8.25f,9.25f,10.25f,11.25f,12.25f,
    0.0f,1.25f,2.5f,3.75f,10.0f,11.25f,12.5f,13.75f
};
static const float K617_W[K617_KEYS] = {
    1,1,1,1,1,1,1,1,1,1,1,1,1,2,
    1.5f,1,1,1,1,1,1,1,1,1,1,1,1,1.5f,
    1.75f,1,1,1,1,1,1,1,1,1,1,1,2.25f,
    2.25f,1,1,1,1,1,1,1,1,1,1,2.75f,
    1.25f,1.25f,1.25f,6.25f,1.25f,1.25f,1.25f,1.25f
};
static const int K617_ROW[K617_KEYS] = {
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    1,1,1,1,1,1,1,1,1,1,1,1,1,1,
    2,2,2,2,2,2,2,2,2,2,2,2,2,
    3,3,3,3,3,3,3,3,3,3,3,3,
    4,4,4,4,4,4,4,4
};
static const int K617_VK[K617_KEYS] = {
    VK_ESCAPE, '1','2','3','4','5','6','7','8','9','0', VK_OEM_MINUS, VK_OEM_PLUS, VK_BACK,
    VK_TAB, 'Q','W','E','R','T','Y','U','I','O','P', VK_OEM_4, VK_OEM_6, VK_OEM_5,
    VK_CAPITAL, 'A','S','D','F','G','H','J','K','L', VK_OEM_1, VK_OEM_7, VK_RETURN,
    VK_LSHIFT, 'Z','X','C','V','B','N','M', VK_OEM_COMMA, VK_OEM_PERIOD, VK_OEM_2, VK_RSHIFT,
    VK_LCONTROL, VK_LWIN, VK_LMENU, VK_SPACE, VK_RMENU, 0, VK_APPS, VK_RCONTROL
};

/* Precomputed geometry matching effects_engine.py */
static float K617_CX[K617_KEYS];
static float K617_CY[K617_KEYS];
static float K617_ANGLE[K617_KEYS];
static float K617_DIST[K617_KEYS];
static int   K617_COLIDX[K617_KEYS];

static void init_k617_geometry(void) {
    for (int i = 0; i < K617_KEYS; i++) {
        float cx = K617_COL[i] + K617_W[i] * 0.5f;
        float cy = (float)K617_ROW[i] + 0.5f;
        float dx = cx - 7.5f;
        float dy = (cy - 2.5f) * 2.0f;
        K617_CX[i] = cx;
        K617_CY[i] = cy;
        K617_ANGLE[i] = atan2f(dy, dx);
        K617_DIST[i] = sqrtf(dx * dx + dy * dy);
        int ci = (int)roundf(K617_COL[i]);
        if (ci < 0) ci = 0;
        if (ci > 13) ci = 13;
        K617_COLIDX[i] = ci;
    }
}

/* ---- Synchronization ---- */
static CRITICAL_SECTION g_lock;
volatile int g_running = 1;
double now_sec(void);

#include "subsystems.h"

/* ---- Hardware Info ---- */
typedef struct {
    int foundFantech;
    unsigned short vid, pid, version;
    char product[128];
    char serial[128];
    int hasVendorHid;
    /* Redragon K617 */
    int foundK617;
    unsigned short kbdVid, kbdPid, kbdVer;
    char kbdPath08[512];
    char kbdPath05[512];
    char kbdPath06[512];
    /* Razer Mouse */
    int foundMouse;
    unsigned short mouseVid, mousePid, mouseVer;
    char mouseProduct[128];
} HardwareInfo;

static HardwareInfo g_hw = {0};
static HANDLE g_k617Handle = INVALID_HANDLE_VALUE;

/* ---- Tuning & Desktop ---- */
typedef struct {
    float lInner, lOuter, lGamma;
    int lCurve, lInvX, lInvY;
    float rInner, rOuter, rGamma;
    int rCurve, rInvX, rInvY;
    float ltDead, ltHair;
    float rtDead, rtHair;
    int swapSticks;
    float rumbleScale;
} TuningConfig;

static TuningConfig g_tuning = {
    0.05f, 1.0f, 1.0f, 0, 0, 0,
    0.05f, 1.0f, 1.0f, 0, 0, 0,
    0.03f, 0.95f, 0.03f, 0.95f,
    0, 1.0f
};

typedef struct {
    int enabled;
    float cursorSpeed;
    float scrollSpeed;
    float accel;
    int comboToggle;
} DesktopConfig;

static DesktopConfig g_desktop = { 0, 950.0f, 18.0f, 1.8f, 1 };

/* ---- K617 RGB Config (28 effects including WASAPI Audio, Ambilight & System Monitor!) ---- */
typedef struct {
    int mode;       /* 0..28 (28 = sys_monitor CPU/RAM/GPU bars) */
    int brightness; /* 0..100 */
    float speed;    /* 0.2..3.0 */
    int direction;  /* 0=right, 1=left, 2=up, 3=down */
    int r1, g1, b1;
    int r2, g2, b2;
    int r3, g3, b3;
    int targetFps;
    int idleMinutes;
    int statusCaps;   /* Smart Status LED: CapsLock */
    int statusDesk;   /* Smart Status LED: PC Mode */
    int statusMacro;  /* Smart Status LED: Active Loop Macro */
    unsigned char perKey[K617_KEYS][3];
    int dirty;
} KbdRgbConfig;

static KbdRgbConfig g_kbdRgb = {
    0, 100, 1.0f, 0,
    255, 77, 46,
    24, 24, 30,
    255, 184, 0,
    35, 0,
    1, 1, 1,
    {{0}}, 0
};

/* System telemetry for K617 Mode 28 (CPU/RAM/GPU RGB bars) */
static volatile float g_sysCpuPct = 0.0f;
static volatile float g_sysRamPct = 0.0f;
static volatile float g_sysGpuTemp = 40.0f;
static volatile float g_sysGpuLoad = 0.0f;
static ULARGE_INTEGER g_prevIdle = {0}, g_prevKern = {0}, g_prevUser = {0};

static void sample_cpu_ram(void) {
    FILETIME ftIdle, ftKern, ftUser;
    if (GetSystemTimes(&ftIdle, &ftKern, &ftUser)) {
        ULARGE_INTEGER i, k, u;
        i.LowPart = ftIdle.dwLowDateTime; i.HighPart = ftIdle.dwHighDateTime;
        k.LowPart = ftKern.dwLowDateTime; k.HighPart = ftKern.dwHighDateTime;
        u.LowPart = ftUser.dwLowDateTime; u.HighPart = ftUser.dwHighDateTime;
        if (g_prevKern.QuadPart != 0) {
            ULONGLONG dIdle = i.QuadPart - g_prevIdle.QuadPart;
            ULONGLONG dTotal = (k.QuadPart - g_prevKern.QuadPart) + (u.QuadPart - g_prevUser.QuadPart);
            if (dTotal > 0) {
                float pct = (float)(100.0 * (1.0 - (double)dIdle / (double)dTotal));
                if (pct < 0.0f) pct = 0.0f;
                if (pct > 100.0f) pct = 100.0f;
                g_sysCpuPct = pct;
            }
        }
        g_prevIdle = i; g_prevKern = k; g_prevUser = u;
    }
    MEMORYSTATUSEX mem;
    mem.dwLength = sizeof(mem);
    if (GlobalMemoryStatusEx(&mem)) {
        g_sysRamPct = (float)mem.dwMemoryLoad;
    }
}

/* Audio-to-Rumble (Bas-Haptik) */
static volatile int g_audioRumbleEn = 0;
static volatile float g_audioRumbleThresh = 0.35f;
static volatile float g_audioRumbleStrength = 0.65f;

/* Dynamic effect internal states (matching effects_engine.py) */
static float g_keyHeat[K617_KEYS] = {0};
static int g_keyPrevDown[K617_KEYS] = {0};
static uint64_t g_keyPressedMask = 0;
static double g_lastKbdActivity = 0.0;
static int g_kbdSleeping = 0;

#define MAX_RIPPLES 12
typedef struct { int active; float col, row, radius, life; } Ripple;
static Ripple g_ripples[MAX_RIPPLES] = {{0}};
static int g_rippleCursor = 0;

#define MAX_LINES 6
typedef struct { int active; int row; float col, life; } CrossLine;
static CrossLine g_lines[MAX_LINES] = {{0}};
static int g_lineCursor = 0;

#define MAX_SPARKS 36
typedef struct { int active; float x, y, vx, vy, life; int r, g, b; } Spark;
static Spark g_sparks[MAX_SPARKS] = {{0}};
static int g_sparkCursor = 0;

static float g_matrixRow[14];
static float g_matrixSpd[14];
static float g_fireGrid[5][14];
static float g_stars[K617_KEYS] = {0};
static float g_glitchTimer = 0.0f;
static unsigned char g_glitchCol[K617_KEYS][3];
static float g_policeTimer = 0.0f;
static float g_heartbeatX = 0.0f;
static float g_radarAngle = 0.0f;
typedef struct { float x, y, vx, vy, rad; } LavaBlob;
static LavaBlob g_blobs[3] = {
    { 3.5f, 1.5f,  0.45f,  0.32f, 2.3f },
    { 7.5f, 2.5f, -0.35f,  0.42f, 2.6f },
    { 11.5f, 2.0f, 0.50f, -0.25f, 2.0f }
};

static float frand01(void) { return (float)rand() / (float)RAND_MAX; }
static float frand_range(float a, float b) { return a + frand01() * (b - a); }

/* ---- Binds & Shared Macros (with toggle_loop & Unicode text typing!) ---- */
#define MAX_BTNS 16
#define MAX_KBD_BINDS 32
#define MAX_MACROS 32
#define MAX_MACRO_STEPS 128

typedef struct {
    int actionType; /* 0=none, 1=key/combo, 2=mouse, 3=media, 4=macro, 5=launch */
    int vk1, vk2, vk3;
    int turboHz;
    int turboToggle;
    int macroId;
    char launchTarget[260];
} ButtonBind;

typedef struct {
    int active;
    int triggerVk;
    int modMask; /* bit0=Ctrl, bit1=Alt, bit2=Shift */
    ButtonBind action;
    int prevDown;
    double turboTimer;
    int turboState;
} KbdMacroBind;

typedef struct {
    int stepType; /* 1=keyDown, 2=keyUp, 3=keyTap, 4=mouseClick, 5=delay, 6=text */
    int vk;
    int delayMs;
    char text[128];
} MacroStep;

typedef struct {
    int active;
    int repeatCount;
    int toggleLoop; /* 1 = toggle_loop mode (like Auto-Clicker / BunnyHop!) */
    int stepCount;
    MacroStep steps[MAX_MACRO_STEPS];
} MacroDef;

static ButtonBind g_binds[MAX_BTNS];
static KbdMacroBind g_kbdBinds[MAX_KBD_BINDS];
static MacroDef g_macros[MAX_MACROS];
static volatile LONG g_macroLoopStop[MAX_MACROS] = {0};
static volatile LONG g_macroLoopRunning[MAX_MACROS] = {0};

static int g_btnPrev[MAX_BTNS] = {0};
static int g_turboLatched[MAX_BTNS] = {0};
static double g_turboTimer[MAX_BTNS] = {0};
static int g_turboHeldState[MAX_BTNS] = {0};
static volatile LONG g_injectingInput = 0;

/* ---- Rumble State ---- */
static WORD g_rumbleLeft = 0;
static WORD g_rumbleRight = 0;
static double g_rumbleEndTime = 0.0;
static int g_rumblePattern = 0;
static double g_patternStart = 0.0;

/* ---- Slot & Polling ---- */
static int g_preferredSlot = -1;
static int g_activeSlot = -1;

#define PKT_HISTORY 512
static double g_pktTimes[PKT_HISTORY];
static int g_pktHead = 0;
static int g_pktCount = 0;
static double g_peakHz = 0.0;
static double g_minIntervalMs = 999.0;
static DWORD g_lastPacket = 0;
static int g_hasLastPacket = 0;

static LARGE_INTEGER g_qpcFreq;
double now_sec(void) {
    LARGE_INTEGER t;
    QueryPerformanceCounter(&t);
    return (double)t.QuadPart / (double)g_qpcFreq.QuadPart;
}

/* ---- Input Injection ---- */
static void send_key_vk(int vk, int down) {
    if (vk <= 0) return;
    INPUT inp;
    ZeroMemory(&inp, sizeof(inp));
    inp.type = INPUT_KEYBOARD;
    inp.ki.wVk = (WORD)vk;
    inp.ki.wScan = (WORD)MapVirtualKeyA((UINT)vk, MAPVK_VK_TO_VSC);
    DWORD flags = down ? 0 : KEYEVENTF_KEYUP;
    if (vk == VK_LEFT || vk == VK_RIGHT || vk == VK_UP || vk == VK_DOWN ||
        vk == VK_INSERT || vk == VK_DELETE || vk == VK_HOME || vk == VK_END ||
        vk == VK_PRIOR || vk == VK_NEXT || vk == VK_RCONTROL || vk == VK_RMENU ||
        vk == VK_LWIN || vk == VK_RWIN || vk == VK_VOLUME_UP || vk == VK_VOLUME_DOWN ||
        vk == VK_VOLUME_MUTE || vk == VK_MEDIA_NEXT_TRACK || vk == VK_MEDIA_PREV_TRACK ||
        vk == VK_MEDIA_PLAY_PAUSE || vk == VK_BROWSER_BACK || vk == VK_BROWSER_FORWARD ||
        vk == VK_SNAPSHOT) {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    inp.ki.dwFlags = flags;
    SendInput(1, &inp, sizeof(INPUT));
}

static void send_unicode_text(const char *utf8) {
    if (!utf8 || !utf8[0]) return;
    WCHAR wbuf[256];
    int n = MultiByteToWideChar(CP_UTF8, 0, utf8, -1, wbuf, 255);
    if (n <= 1) return;
    for (int i = 0; i < n - 1; i++) {
        INPUT inps[2];
        ZeroMemory(inps, sizeof(inps));
        inps[0].type = INPUT_KEYBOARD;
        inps[0].ki.wScan = wbuf[i];
        inps[0].ki.dwFlags = KEYEVENTF_UNICODE;
        inps[1].type = INPUT_KEYBOARD;
        inps[1].ki.wScan = wbuf[i];
        inps[1].ki.dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP;
        SendInput(2, inps, sizeof(INPUT));
        Sleep(4);
    }
}

static void send_mouse_btn(int btn, int down) {
    INPUT inp;
    ZeroMemory(&inp, sizeof(inp));
    inp.type = INPUT_MOUSE;
    switch (btn) {
        case 1: inp.mi.dwFlags = down ? MOUSEEVENTF_LEFTDOWN : MOUSEEVENTF_LEFTUP; break;
        case 2: inp.mi.dwFlags = down ? MOUSEEVENTF_RIGHTDOWN : MOUSEEVENTF_RIGHTUP; break;
        case 3: inp.mi.dwFlags = down ? MOUSEEVENTF_MIDDLEDOWN : MOUSEEVENTF_MIDDLEUP; break;
        case 4: inp.mi.dwFlags = down ? MOUSEEVENTF_XDOWN : MOUSEEVENTF_XUP; inp.mi.mouseData = XBUTTON1; break;
        case 5: inp.mi.dwFlags = down ? MOUSEEVENTF_XDOWN : MOUSEEVENTF_XUP; inp.mi.mouseData = XBUTTON2; break;
        default: return;
    }
    SendInput(1, &inp, sizeof(INPUT));
}

static void send_mouse_move(int dx, int dy) {
    if (dx == 0 && dy == 0) return;
    INPUT inp;
    ZeroMemory(&inp, sizeof(inp));
    inp.type = INPUT_MOUSE;
    inp.mi.dx = dx; inp.mi.dy = dy; inp.mi.dwFlags = MOUSEEVENTF_MOVE;
    SendInput(1, &inp, sizeof(INPUT));
}

static void send_mouse_wheel(int delta, int horiz) {
    if (delta == 0) return;
    INPUT inp;
    ZeroMemory(&inp, sizeof(inp));
    inp.type = INPUT_MOUSE;
    inp.mi.mouseData = (DWORD)delta;
    inp.mi.dwFlags = horiz ? MOUSEEVENTF_HWHEEL : MOUSEEVENTF_WHEEL;
    SendInput(1, &inp, sizeof(INPUT));
}

/* ---- Macro Runner Thread (supports once, repeat_n, AND toggle_loop!) ---- */
typedef struct { int id; MacroDef def; } MacroRunArg;

static DWORD WINAPI macro_thread_proc(LPVOID param) {
    MacroRunArg *arg = (MacroRunArg*)param;
    int id = arg->id;
    int isLoop = arg->def.toggleLoop;
    int reps = arg->def.repeatCount > 0 ? arg->def.repeatCount : 1;

    if (isLoop) {
        InterlockedExchange(&g_macroLoopRunning[id], 1);
        printf("{\"type\":\"macro_loop\",\"id\":%d,\"running\":true}\n", id);
        fflush(stdout);
    }

    int r = 0;
    while (g_running) {
        if (isLoop) {
            if (InterlockedCompareExchange(&g_macroLoopStop[id], 0, 0) != 0) break;
        } else {
            if (r >= reps) break;
        }
        for (int i = 0; i < arg->def.stepCount && g_running; i++) {
            if (isLoop && InterlockedCompareExchange(&g_macroLoopStop[id], 0, 0) != 0) break;
            MacroStep *s = &arg->def.steps[i];
            if (s->stepType == 1) {
                InterlockedIncrement(&g_injectingInput);
                send_key_vk(s->vk, 1);
                InterlockedDecrement(&g_injectingInput);
            } else if (s->stepType == 2) {
                InterlockedIncrement(&g_injectingInput);
                send_key_vk(s->vk, 0);
                InterlockedDecrement(&g_injectingInput);
            } else if (s->stepType == 3) {
                InterlockedIncrement(&g_injectingInput);
                send_key_vk(s->vk, 1); Sleep(14); send_key_vk(s->vk, 0);
                InterlockedDecrement(&g_injectingInput);
            } else if (s->stepType == 4) {
                send_mouse_btn(s->vk, 1); Sleep(12); send_mouse_btn(s->vk, 0);
            } else if (s->stepType == 5) {
                if (s->delayMs > 0) Sleep((DWORD)s->delayMs);
            } else if (s->stepType == 6) {
                InterlockedIncrement(&g_injectingInput);
                send_unicode_text(s->text);
                InterlockedDecrement(&g_injectingInput);
            }
            if (s->stepType != 5 && s->delayMs > 0) Sleep((DWORD)s->delayMs);
        }
        r++;
        if (isLoop) Sleep(5);
    }

    if (isLoop) {
        InterlockedExchange(&g_macroLoopRunning[id], 0);
        InterlockedExchange(&g_macroLoopStop[id], 0);
        printf("{\"type\":\"macro_loop\",\"id\":%d,\"running\":false}\n", id);
        fflush(stdout);
    }
    free(arg);
    return 0;
}

static void trigger_macro(int macroId) {
    if (macroId < 0 || macroId >= MAX_MACROS) return;
    if (!g_macros[macroId].active || g_macros[macroId].stepCount <= 0) return;

    /* If toggle_loop macro is already running, stop it! */
    if (g_macros[macroId].toggleLoop && InterlockedCompareExchange(&g_macroLoopRunning[macroId], 0, 0) != 0) {
        InterlockedExchange(&g_macroLoopStop[macroId], 1);
        return;
    }

    InterlockedExchange(&g_macroLoopStop[macroId], 0);
    MacroRunArg *arg = (MacroRunArg*)malloc(sizeof(MacroRunArg));
    if (!arg) return;
    arg->id = macroId;
    arg->def = g_macros[macroId];
    HANDLE h = CreateThread(NULL, 0, macro_thread_proc, arg, 0, NULL);
    if (h) CloseHandle(h);
    else free(arg);
}

static void stop_all_macro_loops(void) {
    for (int i = 0; i < MAX_MACROS; i++) {
        InterlockedExchange(&g_macroLoopStop[i], 1);
    }
}

void engine_send_key_vk(int vk, int down) {
    send_key_vk(vk, down);
}

void engine_trigger_macro(int macroId) {
    trigger_macro(macroId);
}

static void exec_bind(const ButtonBind *b, int down) {
    if (b->actionType == 0) return;
    if (b->actionType == 1 || b->actionType == 3) {
        InterlockedIncrement(&g_injectingInput);
        if (down) {
            if (b->vk3 > 0) send_key_vk(b->vk3, 1);
            if (b->vk2 > 0) send_key_vk(b->vk2, 1);
            if (b->vk1 > 0) send_key_vk(b->vk1, 1);
        } else {
            if (b->vk1 > 0) send_key_vk(b->vk1, 0);
            if (b->vk2 > 0) send_key_vk(b->vk2, 0);
            if (b->vk3 > 0) send_key_vk(b->vk3, 0);
        }
        InterlockedDecrement(&g_injectingInput);
    } else if (b->actionType == 2) {
        send_mouse_btn(b->vk1, down);
    } else if (b->actionType == 4 && down) {
        trigger_macro(b->macroId);
    } else if (b->actionType == 5 && down) {
        if (b->launchTarget[0] != '\0') {
            ShellExecuteA(NULL, "open", b->launchTarget, NULL, NULL, SW_SHOWNORMAL);
        }
    }
}

/* ---- HSV -> RGB ---- */
static void hsv_to_rgb(float h, float s, float v, int *r, int *g, int *b) {
    h = fmodf(h, 1.0f);
    if (h < 0.0f) h += 1.0f;
    float h6 = h * 6.0f;
    int i = (int)floorf(h6);
    float f = h6 - i;
    float p = v * (1.0f - s);
    float q = v * (1.0f - s * f);
    float t = v * (1.0f - s * (1.0f - f));
    float rf=0, gf=0, bf=0;
    switch (i % 6) {
        case 0: rf = v; gf = t; bf = p; break;
        case 1: rf = q; gf = v; bf = p; break;
        case 2: rf = p; gf = v; bf = t; break;
        case 3: rf = p; gf = q; bf = v; break;
        case 4: rf = t; gf = p; bf = v; break;
        case 5: rf = v; gf = p; bf = q; break;
    }
    *r = (int)(rf * 255.0f);
    *g = (int)(gf * 255.0f);
    *b = (int)(bf * 255.0f);
}

static int clamp255(int v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }

/* ---- Send 382-byte Direct RGB Frame to Redragon K617 (Col08) ---- */
static void k617_send_frame(const unsigned char rgb61[K617_KEYS][3]) {
    if (g_k617Handle == INVALID_HANDLE_VALUE) {
        if (g_hw.kbdPath08[0] != '\0') {
            g_k617Handle = CreateFileA(g_hw.kbdPath08, GENERIC_READ | GENERIC_WRITE,
                                       FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
        }
        if (g_k617Handle == INVALID_HANDLE_VALUE) return;
    }
    unsigned char pkt[K617_PKT_LEN];
    memset(pkt, 0, sizeof(pkt));
    pkt[0] = 0x08; pkt[1] = 0x0A; pkt[2] = 0x7A; pkt[3] = 0x01;
    for (int i = 0; i < K617_KEYS; i++) {
        int pos = K617_LED_POS[i];
        int off = 4 + pos * 3;
        pkt[off + 0] = rgb61[i][0];
        pkt[off + 1] = rgb61[i][1];
        pkt[off + 2] = rgb61[i][2];
    }
    if (!HidD_SetFeature(g_k617Handle, pkt, K617_PKT_LEN)) {
        CloseHandle(g_k617Handle);
        g_k617Handle = INVALID_HANDLE_VALUE;
    }
}

/* ---- Send Firmware Template Burst to Redragon K617 (Col05 + Col06) ---- */
static void k617_send_fw_file(const char *path) {
    FILE *fp = fopen(path, "rb");
    if (!fp) return;
    fseek(fp, 0, SEEK_END);
    long sz = ftell(fp);
    fseek(fp, 0, SEEK_SET);
    if (sz < 6 + 1032) { fclose(fp); return; }
    unsigned char *buf = (unsigned char*)malloc((size_t)sz);
    if (!buf) { fclose(fp); return; }
    fread(buf, 1, (size_t)sz, fp);
    fclose(fp);

    /* Close Col08 first, just like k617_driver.py */
    if (g_k617Handle != INVALID_HANDLE_VALUE) {
        CloseHandle(g_k617Handle);
        g_k617Handle = INVALID_HANDLE_VALUE;
    }

    if (g_hw.kbdPath05[0] != '\0' && g_hw.kbdPath06[0] != '\0') {
        HANDLE h05 = CreateFileA(g_hw.kbdPath05, GENERIC_READ | GENERIC_WRITE,
                                 FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
        HANDLE h06 = CreateFileA(g_hw.kbdPath06, GENERIC_READ | GENERIC_WRITE,
                                 FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
        if (h05 != INVALID_HANDLE_VALUE && h06 != INVALID_HANDLE_VALUE) {
            HidD_SetFeature(h05, buf, 6);
            Sleep(5);
            long off = 6;
            while (off + 1032 <= sz) {
                HidD_SetFeature(h06, buf + off, 1032);
                Sleep(5);
                off += 1032;
            }
        }
        if (h05 != INVALID_HANDLE_VALUE) CloseHandle(h05);
        if (h06 != INVALID_HANDLE_VALUE) CloseHandle(h06);
    }
    free(buf);
}

/* ---- Curve & Deadzone Math ---- */
static void process_stick(float rx, float ry, float inner, float outer, int curve, float gamma, int invX, int invY, float *ox, float *oy) {
    if (invX) rx = -rx;
    if (invY) ry = -ry;
    float mag = sqrtf(rx * rx + ry * ry);
    if (mag <= inner || mag < 1e-6f) { *ox = 0.0f; *oy = 0.0f; return; }
    float effOuter = outer > inner + 0.05f ? outer : inner + 0.05f;
    float norm = (mag - inner) / (effOuter - inner);
    if (norm > 1.0f) norm = 1.0f;
    if (norm < 0.0f) norm = 0.0f;
    float curved = norm;
    switch (curve) {
        case 1: curved = powf(norm, 2.2f); break;
        case 2: curved = powf(norm, 0.55f); break;
        case 3: curved = norm * norm * (3.0f - 2.0f * norm); break;
        case 4: curved = powf(norm, gamma > 0.1f ? gamma : 1.0f); break;
        default: curved = norm; break;
    }
    *ox = (rx / mag) * curved;
    *oy = (ry / mag) * curved;
}

static float process_trigger(float raw, float dead, float hair) {
    if (raw <= dead) return 0.0f;
    float effMax = hair > dead + 0.05f ? hair : dead + 0.05f;
    float v = (raw - dead) / (effMax - dead);
    return v > 1.0f ? 1.0f : (v < 0.0f ? 0.0f : v);
}

/* ---- Hardware Discovery (Fantech Shooter III + Redragon K617 Col05/Col06/Col08) ---- */
static void scan_hardware(void) {
    HardwareInfo info;
    ZeroMemory(&info, sizeof(info));

    GUID hidGuid;
    HidD_GetHidGuid(&hidGuid);
    HDEVINFO devs = SetupDiGetClassDevsA(&hidGuid, NULL, NULL, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE);
    if (devs == INVALID_HANDLE_VALUE) return;

    SP_DEVICE_INTERFACE_DATA ifData;
    ifData.cbSize = sizeof(ifData);
    for (DWORD i = 0; SetupDiEnumDeviceInterfaces(devs, NULL, &hidGuid, i, &ifData); i++) {
        DWORD reqSize = 0;
        SetupDiGetDeviceInterfaceDetailA(devs, &ifData, NULL, 0, &reqSize, NULL);
        if (reqSize == 0) continue;
        PSP_DEVICE_INTERFACE_DETAIL_DATA_A detail = (PSP_DEVICE_INTERFACE_DETAIL_DATA_A)malloc(reqSize);
        if (!detail) continue;
        detail->cbSize = sizeof(SP_DEVICE_INTERFACE_DETAIL_DATA_A);
        if (SetupDiGetDeviceInterfaceDetailA(devs, &ifData, detail, reqSize, NULL, NULL)) {
            int isFantech = (strstr(detail->DevicePath, "vid_0283") || strstr(detail->DevicePath, "VID_0283"));
            int isK617 = ((strstr(detail->DevicePath, "vid_258a") || strstr(detail->DevicePath, "VID_258A")) &&
                          (strstr(detail->DevicePath, "pid_0049") || strstr(detail->DevicePath, "PID_0049")));
            int isRazer = (strstr(detail->DevicePath, "vid_1532") || strstr(detail->DevicePath, "VID_1532"));
            if (isFantech || isK617 || isRazer) {
                HANDLE h = CreateFileA(detail->DevicePath, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
                if (h != INVALID_HANDLE_VALUE) {
                    HIDD_ATTRIBUTES attr; attr.Size = sizeof(attr);
                    if (HidD_GetAttributes(h, &attr)) {
                        if (isFantech) {
                            info.foundFantech = 1; info.vid = attr.VendorID; info.pid = attr.ProductID;
                            if (attr.VersionNumber != 0) info.version = attr.VersionNumber;
                            WCHAR wprod[128] = {0}, wser[128] = {0};
                            if (info.product[0] == '\0' && HidD_GetProductString(h, wprod, sizeof(wprod)))
                                WideCharToMultiByte(CP_UTF8, 0, wprod, -1, info.product, sizeof(info.product), NULL, NULL);
                            if (info.serial[0] == '\0' && HidD_GetSerialNumberString(h, wser, sizeof(wser)))
                                WideCharToMultiByte(CP_UTF8, 0, wser, -1, info.serial, sizeof(info.serial), NULL, NULL);
                        }
                        if (isK617) {
                            info.foundK617 = 1; info.kbdVid = attr.VendorID; info.kbdPid = attr.ProductID;
                            if (attr.VersionNumber != 0) info.kbdVer = attr.VersionNumber;
                        }
                        if (isRazer) {
                            info.foundMouse = 1; info.mouseVid = attr.VendorID; info.mousePid = attr.ProductID;
                            if (attr.VersionNumber != 0) info.mouseVer = attr.VersionNumber;
                            WCHAR wmprod[128] = {0};
                            if (info.mouseProduct[0] == '\0' && HidD_GetProductString(h, wmprod, sizeof(wmprod)))
                                WideCharToMultiByte(CP_UTF8, 0, wmprod, -1, info.mouseProduct, sizeof(info.mouseProduct), NULL, NULL);
                        }
                    }
                    PHIDP_PREPARSED_DATA ppd = NULL;
                    if (HidD_GetPreparsedData(h, &ppd)) {
                        HIDP_CAPS caps;
                        if (HidP_GetCaps(ppd, &caps) == HIDP_STATUS_SUCCESS) {
                            if (isFantech && caps.UsagePage == 0xFFF0) info.hasVendorHid = 1;
                            if (isK617) {
                                if (caps.FeatureReportByteLength == K617_PKT_LEN)
                                    strncpy(info.kbdPath08, detail->DevicePath, sizeof(info.kbdPath08) - 1);
                                else if (caps.FeatureReportByteLength == 6)
                                    strncpy(info.kbdPath05, detail->DevicePath, sizeof(info.kbdPath05) - 1);
                                else if (caps.FeatureReportByteLength == 1032)
                                    strncpy(info.kbdPath06, detail->DevicePath, sizeof(info.kbdPath06) - 1);
                            }
                        }
                        HidD_FreePreparsedData(ppd);
                    }
                    CloseHandle(h);
                }
            }
        }
        free(detail);
    }
    SetupDiDestroyDeviceInfoList(devs);

    EnterCriticalSection(&g_lock);
    g_hw = info;
    if (!info.foundK617 && g_k617Handle != INVALID_HANDLE_VALUE) {
        CloseHandle(g_k617Handle);
        g_k617Handle = INVALID_HANDLE_VALUE;
    }
    LeaveCriticalSection(&g_lock);
}

static void apply_rumble_hw(int slot, WORD left, WORD right) {
    if (slot < 0 || slot > 3 || !pXInputSetState) return;
    MY_XINPUT_VIBRATION vib = { left, right };
    pXInputSetState((DWORD)slot, &vib);
}

static int hex_nibble(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return 0;
}

/* ---- Stdin Command Reader Thread ---- */
static DWORD WINAPI stdin_thread_proc(LPVOID param) {
    (void)param;
    char line[2048];
    while (g_running && fgets(line, sizeof(line), stdin)) {
        size_t len = strlen(line);
        while (len > 0 && (line[len - 1] == '\r' || line[len - 1] == '\n')) line[--len] = '\0';
        if (len == 0) continue;

        EnterCriticalSection(&g_lock);
        if (strncmp(line, "QUIT", 4) == 0) {
            g_running = 0;
        } else if (strncmp(line, "SLOT ", 5) == 0) {
            g_preferredSlot = atoi(line + 5);
        } else if (strncmp(line, "RESET_PEAK", 10) == 0) {
            g_peakHz = 0.0; g_minIntervalMs = 999.0; g_pktCount = 0;
        } else if (strncmp(line, "RESET_MOUSE", 11) == 0) {
            mouse_reset_stats();
        } else if (strncmp(line, "MOUSE_CLEAR_BINDS", 17) == 0) {
            EnterCriticalSection(&g_mouseLock);
            ZeroMemory(g_mouseBinds, sizeof(g_mouseBinds));
            LeaveCriticalSection(&g_mouseLock);
        } else if (strncmp(line, "MOUSE_BIND ", 11) == 0) {
            int slot=0, at=0, v1=0, v2=0, v3=0, mid=-1;
            if (sscanf(line + 11, "%d %d %d %d %d %d", &slot, &at, &v1, &v2, &v3, &mid) >= 2 && slot >= 0 && slot < 3) {
                EnterCriticalSection(&g_mouseLock);
                g_mouseBinds[slot].actionType = at;
                g_mouseBinds[slot].vk1 = v1;
                g_mouseBinds[slot].vk2 = v2;
                g_mouseBinds[slot].vk3 = v3;
                g_mouseBinds[slot].macroId = mid;
                LeaveCriticalSection(&g_mouseLock);
            }
        } else if (strncmp(line, "MOUSE_LAUNCH ", 13) == 0) {
            char *sp = strchr(line + 13, ' ');
            if (sp) {
                int slot = atoi(line + 13);
                if (slot >= 0 && slot < 3) {
                    EnterCriticalSection(&g_mouseLock);
                    strncpy(g_mouseBinds[slot].launchTarget, sp + 1, sizeof(g_mouseBinds[slot].launchTarget) - 1);
                    g_mouseBinds[slot].launchTarget[sizeof(g_mouseBinds[slot].launchTarget) - 1] = '\0';
                    LeaveCriticalSection(&g_mouseLock);
                }
            }
        } else if (strncmp(line, "KBD_AUDIO_SENS ", 15) == 0) {
            float s = (float)atof(line + 15);
            if (s < 0.2f) s = 0.2f;
            if (s > 5.0f) s = 5.0f;
            g_audioSens = s;
        } else if (strncmp(line, "KBD_STATUS_LEDS ", 16) == 0) {
            int c=1, d=1, m=1;
            if (sscanf(line + 16, "%d %d %d", &c, &d, &m) == 3) {
                g_kbdRgb.statusCaps = c ? 1 : 0;
                g_kbdRgb.statusDesk = d ? 1 : 0;
                g_kbdRgb.statusMacro = m ? 1 : 0;
                g_kbdRgb.dirty = 1;
            }
        } else if (strncmp(line, "SYS_GPU ", 8) == 0) {
            float gt = 40.0f, gl = 0.0f;
            if (sscanf(line + 8, "%f %f", &gt, &gl) >= 1) {
                g_sysGpuTemp = gt;
                g_sysGpuLoad = gl;
            }
        } else if (strncmp(line, "AUDIO_RUMBLE ", 13) == 0) {
            int en = 0, th = 35, st = 65;
            if (sscanf(line + 13, "%d %d %d", &en, &th, &st) >= 1) {
                g_audioRumbleEn = en ? 1 : 0;
                g_audioRumbleThresh = (th < 5 ? 5 : (th > 95 ? 95 : th)) / 100.0f;
                g_audioRumbleStrength = (st < 10 ? 10 : (st > 100 ? 100 : st)) / 100.0f;
            }
        } else if (strncmp(line, "RUMBLE ", 7) == 0) {
            int l = 0, r = 0, ms = 0;
            if (sscanf(line + 7, "%d %d %d", &l, &r, &ms) >= 2) {
                if (l < 0) l = 0;
                if (l > 65535) l = 65535;
                if (r < 0) r = 0;
                if (r > 65535) r = 65535;
                g_rumblePattern = 0; g_rumbleLeft = (WORD)l; g_rumbleRight = (WORD)r;
                g_rumbleEndTime = (ms > 0) ? (now_sec() + ms / 1000.0) : 0.0;
            }
        } else if (strncmp(line, "PATTERN ", 8) == 0) {
            const char *p = line + 8;
            g_patternStart = now_sec();
            if (strcmp(p, "pulse") == 0) g_rumblePattern = 1;
            else if (strcmp(p, "heartbeat") == 0) g_rumblePattern = 2;
            else if (strcmp(p, "wave") == 0) g_rumblePattern = 3;
            else if (strcmp(p, "rev") == 0) g_rumblePattern = 4;
            else { g_rumblePattern = 0; g_rumbleLeft = 0; g_rumbleRight = 0; g_rumbleEndTime = 0.0; }
        } else if (strncmp(line, "TUNING ", 7) == 0) {
            TuningConfig tc = g_tuning;
            int n = sscanf(line + 7, "%f %f %d %f %d %d %f %f %d %f %d %d %f %f %f %f %d %f",
                &tc.lInner, &tc.lOuter, &tc.lCurve, &tc.lGamma, &tc.lInvX, &tc.lInvY,
                &tc.rInner, &tc.rOuter, &tc.rCurve, &tc.rGamma, &tc.rInvX, &tc.rInvY,
                &tc.ltDead, &tc.ltHair, &tc.rtDead, &tc.rtHair,
                &tc.swapSticks, &tc.rumbleScale);
            if (n >= 18) g_tuning = tc;
        } else if (strncmp(line, "DESKTOP ", 8) == 0) {
            int en = 0, ct = 1;
            float cs = 950.0f, ss = 18.0f, ac = 1.8f;
            if (sscanf(line + 8, "%d %f %f %f %d", &en, &cs, &ss, &ac, &ct) >= 4) {
                g_desktop.enabled = en ? 1 : 0; g_desktop.cursorSpeed = cs;
                g_desktop.scrollSpeed = ss; g_desktop.accel = ac; g_desktop.comboToggle = ct ? 1 : 0;
            }
        } else if (strncmp(line, "CLEAR_BINDS", 11) == 0) {
            ZeroMemory(g_binds, sizeof(g_binds));
            ZeroMemory(g_turboLatched, sizeof(g_turboLatched));
        } else if (strncmp(line, "BIND ", 5) == 0) {
            int idx = 0, at = 0, v1 = 0, v2 = 0, v3 = 0, thz = 0, tt = 0, mid = -1;
            if (sscanf(line + 5, "%d %d %d %d %d %d %d %d", &idx, &at, &v1, &v2, &v3, &thz, &tt, &mid) >= 5) {
                if (idx >= 0 && idx < MAX_BTNS) {
                    g_binds[idx].actionType = at;
                    g_binds[idx].vk1 = v1; g_binds[idx].vk2 = v2; g_binds[idx].vk3 = v3;
                    g_binds[idx].turboHz = thz; g_binds[idx].turboToggle = tt; g_binds[idx].macroId = mid;
                }
            }
        } else if (strncmp(line, "LAUNCH ", 7) == 0) {
            char *sp = strchr(line + 7, ' ');
            if (sp) {
                int idx = atoi(line + 7);
                if (idx >= 0 && idx < MAX_BTNS) {
                    strncpy(g_binds[idx].launchTarget, sp + 1, sizeof(g_binds[idx].launchTarget) - 1);
                    g_binds[idx].launchTarget[sizeof(g_binds[idx].launchTarget) - 1] = '\0';
                }
            }
        } else if (strncmp(line, "CLEAR_MACROS", 12) == 0) {
            stop_all_macro_loops();
            ZeroMemory(g_macros, sizeof(g_macros));
        } else if (strncmp(line, "MACRO_START ", 12) == 0) {
            int id = 0, rep = 1, tloop = 0;
            if (sscanf(line + 12, "%d %d %d", &id, &rep, &tloop) >= 1 && id >= 0 && id < MAX_MACROS) {
                ZeroMemory(&g_macros[id], sizeof(MacroDef));
                g_macros[id].active = 1;
                g_macros[id].repeatCount = rep > 0 ? rep : 1;
                g_macros[id].toggleLoop = tloop ? 1 : 0;
            }
        } else if (strncmp(line, "MACRO_STEP ", 11) == 0) {
            int id = 0, st = 0, vk = 0, dms = 0;
            if (sscanf(line + 11, "%d %d %d %d", &id, &st, &vk, &dms) >= 3 && id >= 0 && id < MAX_MACROS) {
                MacroDef *m = &g_macros[id];
                if (m->stepCount < MAX_MACRO_STEPS) {
                    m->steps[m->stepCount].stepType = st;
                    m->steps[m->stepCount].vk = vk;
                    m->steps[m->stepCount].delayMs = dms;
                    m->stepCount++;
                }
            }
        } else if (strncmp(line, "MACRO_TEXT ", 11) == 0) {
            int id = 0, dms = 0;
            char *sp1 = strchr(line + 11, ' ');
            if (sp1) {
                id = atoi(line + 11);
                char *sp2 = strchr(sp1 + 1, ' ');
                if (sp2 && id >= 0 && id < MAX_MACROS) {
                    dms = atoi(sp1 + 1);
                    MacroDef *m = &g_macros[id];
                    if (m->stepCount < MAX_MACRO_STEPS) {
                        m->steps[m->stepCount].stepType = 6;
                        m->steps[m->stepCount].vk = 0;
                        m->steps[m->stepCount].delayMs = dms;
                        strncpy(m->steps[m->stepCount].text, sp2 + 1, sizeof(m->steps[m->stepCount].text) - 1);
                        m->stepCount++;
                    }
                }
            }
        } else if (strncmp(line, "RUN_MACRO ", 10) == 0) {
            trigger_macro(atoi(line + 10));
        } else if (strncmp(line, "STOP_MACROS", 11) == 0) {
            stop_all_macro_loops();
        } else if (strncmp(line, "KBD_MODE ", 9) == 0) {
            int m=0, br=100, dr=0, r1=255, g1=77, b1=46, r2=24, g2=24, b2=30, r3=255, g3=184, b3=0, fps=35, idle=0;
            float sp = 1.0f;
            int n = sscanf(line + 9, "%d %d %f %d %d %d %d %d %d %d %d %d %d %d %d",
                &m, &br, &sp, &dr, &r1, &g1, &b1, &r2, &g2, &b2, &r3, &g3, &b3, &fps, &idle);
            if (n >= 7) {
                g_kbdRgb.mode = m;
                g_kbdRgb.brightness = br < 0 ? 0 : (br > 100 ? 100 : br);
                g_kbdRgb.speed = sp < 0.2f ? 0.2f : (sp > 3.5f ? 3.5f : sp);
                g_kbdRgb.direction = dr;
                g_kbdRgb.r1 = clamp255(r1); g_kbdRgb.g1 = clamp255(g1); g_kbdRgb.b1 = clamp255(b1);
                if (n >= 10) { g_kbdRgb.r2 = clamp255(r2); g_kbdRgb.g2 = clamp255(g2); g_kbdRgb.b2 = clamp255(b2); }
                if (n >= 13) { g_kbdRgb.r3 = clamp255(r3); g_kbdRgb.g3 = clamp255(g3); g_kbdRgb.b3 = clamp255(b3); }
                if (n >= 14) g_kbdRgb.targetFps = fps < 10 ? 10 : (fps > 60 ? 60 : fps);
                if (n >= 15) g_kbdRgb.idleMinutes = idle < 0 ? 0 : idle;
                g_kbdRgb.dirty = 1;
                g_kbdSleeping = 0;
                g_lastKbdActivity = now_sec();
            }
        } else if (strncmp(line, "KBD_PERKEY ", 11) == 0) {
            const char *hex = line + 11;
            size_t hlen = strlen(hex);
            for (int i = 0; i < K617_KEYS && (size_t)(i * 6 + 5) < hlen; i++) {
                g_kbdRgb.perKey[i][0] = (unsigned char)((hex_nibble(hex[i*6+0]) << 4) | hex_nibble(hex[i*6+1]));
                g_kbdRgb.perKey[i][1] = (unsigned char)((hex_nibble(hex[i*6+2]) << 4) | hex_nibble(hex[i*6+3]));
                g_kbdRgb.perKey[i][2] = (unsigned char)((hex_nibble(hex[i*6+4]) << 4) | hex_nibble(hex[i*6+5]));
            }
            g_kbdRgb.dirty = 1;
        } else if (strncmp(line, "KBD_FW_FILE ", 12) == 0) {
            g_kbdRgb.mode = 0;
            k617_send_fw_file(line + 12);
        } else if (strncmp(line, "KBD_CLEAR_BINDS", 15) == 0) {
            ZeroMemory(g_kbdBinds, sizeof(g_kbdBinds));
        } else if (strncmp(line, "KBD_BIND ", 9) == 0) {
            int slot=0, trig=0, mod=0, at=0, v1=0, v2=0, v3=0, thz=0, mid=-1;
            if (sscanf(line + 9, "%d %d %d %d %d %d %d %d %d", &slot, &trig, &mod, &at, &v1, &v2, &v3, &thz, &mid) >= 5) {
                if (slot >= 0 && slot < MAX_KBD_BINDS) {
                    g_kbdBinds[slot].active = (at != 0 && trig > 0) ? 1 : 0;
                    g_kbdBinds[slot].triggerVk = trig;
                    g_kbdBinds[slot].modMask = mod;
                    g_kbdBinds[slot].action.actionType = at;
                    g_kbdBinds[slot].action.vk1 = v1; g_kbdBinds[slot].action.vk2 = v2; g_kbdBinds[slot].action.vk3 = v3;
                    g_kbdBinds[slot].action.turboHz = thz; g_kbdBinds[slot].action.macroId = mid;
                }
            }
        } else if (strncmp(line, "KBD_LAUNCH ", 11) == 0) {
            char *sp = strchr(line + 11, ' ');
            if (sp) {
                int slot = atoi(line + 11);
                if (slot >= 0 && slot < MAX_KBD_BINDS) {
                    strncpy(g_kbdBinds[slot].action.launchTarget, sp + 1, sizeof(g_kbdBinds[slot].action.launchTarget) - 1);
                    g_kbdBinds[slot].action.launchTarget[sizeof(g_kbdBinds[slot].action.launchTarget) - 1] = '\0';
                }
            }
        }
        LeaveCriticalSection(&g_lock);
    }
    g_running = 0;
    return 0;
}

static void print_json_str(const char *s) {
    putchar('"');
    for (; *s; s++) {
        if (*s == '"' || *s == '\\') { putchar('\\'); putchar(*s); }
        else if ((unsigned char)*s >= 0x20) putchar(*s);
    }
    putchar('"');
}

int main(void) {
    srand((unsigned int)GetTickCount());
    init_k617_geometry();
    QueryPerformanceFrequency(&g_qpcFreq);
    timeBeginPeriod(1);
    InitializeCriticalSection(&g_lock);
    InitializeCriticalSection(&g_mouseLock);
    setvbuf(stdout, NULL, _IOFBF, 16384);

    for (int i = 0; i < 14; i++) {
        g_matrixRow[i] = frand_range(-6.0f, 0.0f);
        g_matrixSpd[i] = frand_range(2.5f, 5.5f);
    }
    for (int i = 0; i < K617_KEYS; i++) {
        g_kbdRgb.perKey[i][0] = 255; g_kbdRgb.perKey[i][1] = 77; g_kbdRgb.perKey[i][2] = 46;
        g_glitchCol[i][0] = 0; g_glitchCol[i][1] = 240; g_glitchCol[i][2] = 255;
    }

    HMODULE xmod = LoadLibraryA("xinput1_4.dll");
    if (!xmod) xmod = LoadLibraryA("xinput9_1_0.dll");
    if (xmod) {
        pXInputGetState = (PFN_XInputGetState)GetProcAddress(xmod, "XInputGetState");
        pXInputSetState = (PFN_XInputSetState)GetProcAddress(xmod, "XInputSetState");
    }

    scan_hardware();
    HANDLE hStdin = CreateThread(NULL, 0, stdin_thread_proc, NULL, 0, NULL);
    HANDLE hWasapi = CreateThread(NULL, 0, wasapi_thread_proc, NULL, 0, NULL);
    HANDLE hMouse = CreateThread(NULL, 0, mouse_thread_proc, NULL, 0, NULL);

    double tStart = now_sec();
    g_lastKbdActivity = tStart;
    double lastEmit = 0.0, lastLoop = tStart, lastHwScan = tStart, lastRgbFrame = 0.0, lastFgCheck = 0.0, lastSysSample = 0.0;
    char lastFgExe[128] = {0};
    WORD lastSentButtons = 0;
    int lastConnected = -1;

    double mouseAccX = 0.0, mouseAccY = 0.0, scrollAccY = 0.0, scrollAccX = 0.0;
    double comboHoldStart = 0.0;
    int comboTriggered = 0;
    int deskBtnPrev[14] = {0};
    double volRepeatTimer = 0.0;

    WORD prevAppliedL = 0, prevAppliedR = 0;
    double lastRumbleRefresh = 0.0;
    int lastStaticSentMode = -1;

    while (g_running) {
        double tNow = now_sec();
        double dt = tNow - lastLoop;
        if (dt > 0.05) dt = 0.05;
        if (dt < 0.0001) dt = 0.0001;
        lastLoop = tNow;

        if (tNow - lastHwScan >= 2.5) {
            scan_hardware();
            lastHwScan = tNow;
        }

        if (tNow - lastSysSample >= 0.8) {
            lastSysSample = tNow;
            sample_cpu_ram();
        }

        if (tNow - lastFgCheck >= 0.45) {
            lastFgCheck = tNow;
            char curExe[128];
            get_foreground_exe(curExe, sizeof(curExe));
            if (curExe[0] != '\0' && _stricmp(curExe, lastFgExe) != 0) {
                strncpy(lastFgExe, curExe, sizeof(lastFgExe) - 1);
                printf("{\"type\":\"foreground\",\"exe\":");
                print_json_str(curExe);
                printf("}\n");
                fflush(stdout);
            }
        }

        EnterCriticalSection(&g_lock);
        int prefSlot = g_preferredSlot;
        TuningConfig tuning = g_tuning;
        DesktopConfig desktop = g_desktop;
        KbdRgbConfig kbdRgb = g_kbdRgb;
        g_kbdRgb.dirty = 0;
        LeaveCriticalSection(&g_lock);

        /* ---- XInput Controller Poll ---- */
        MY_XINPUT_STATE st;
        ZeroMemory(&st, sizeof(st));
        int connected = 0, slot = -1;
        if (pXInputGetState) {
            if (prefSlot >= 0 && prefSlot <= 3) {
                if (pXInputGetState((DWORD)prefSlot, &st) == ERROR_SUCCESS) { connected = 1; slot = prefSlot; }
            } else {
                for (int i = 0; i < 4; i++) {
                    if (pXInputGetState((DWORD)i, &st) == ERROR_SUCCESS) { connected = 1; slot = i; break; }
                }
            }
        }
        g_activeSlot = slot;

        double pollingHz = 0.0, avgIntervalMs = 0.0;
        if (connected) {
            if (!g_hasLastPacket) { g_lastPacket = st.dwPacketNumber; g_hasLastPacket = 1; }
            else if (st.dwPacketNumber != g_lastPacket) {
                if (g_pktCount > 0) {
                    int prevIdx = (g_pktHead - 1 + PKT_HISTORY) % PKT_HISTORY;
                    double ivMs = (tNow - g_pktTimes[prevIdx]) * 1000.0;
                    if (ivMs >= 0.4 && ivMs < g_minIntervalMs) g_minIntervalMs = ivMs;
                }
                g_pktTimes[g_pktHead] = tNow;
                g_pktHead = (g_pktHead + 1) % PKT_HISTORY;
                if (g_pktCount < PKT_HISTORY) g_pktCount++;
                g_lastPacket = st.dwPacketNumber;
            }
            int inWin = 0; double oldest = tNow, newest = 0.0;
            for (int i = 0; i < g_pktCount; i++) {
                int idx = (g_pktHead - 1 - i + PKT_HISTORY) % PKT_HISTORY;
                double pt = g_pktTimes[idx];
                if (tNow - pt <= 0.5) { inWin++; if (pt < oldest) oldest = pt; if (pt > newest) newest = pt; }
                else break;
            }
            if (inWin >= 2 && (newest - oldest) > 0.005) {
                pollingHz = (double)(inWin - 1) / (newest - oldest);
                if (pollingHz > 1200.0) pollingHz = 1000.0;
                avgIntervalMs = 1000.0 / pollingHz;
                if (pollingHz > g_peakHz) g_peakHz = pollingHz;
            }
        } else { g_hasLastPacket = 0; g_pktCount = 0; }

        float rawLX = connected ? (st.Gamepad.sThumbLX >= 0 ? st.Gamepad.sThumbLX / 32767.0f : st.Gamepad.sThumbLX / 32768.0f) : 0.0f;
        float rawLY = connected ? (st.Gamepad.sThumbLY >= 0 ? st.Gamepad.sThumbLY / 32767.0f : st.Gamepad.sThumbLY / 32768.0f) : 0.0f;
        float rawRX = connected ? (st.Gamepad.sThumbRX >= 0 ? st.Gamepad.sThumbRX / 32767.0f : st.Gamepad.sThumbRX / 32768.0f) : 0.0f;
        float rawRY = connected ? (st.Gamepad.sThumbRY >= 0 ? st.Gamepad.sThumbRY / 32767.0f : st.Gamepad.sThumbRY / 32768.0f) : 0.0f;
        float rawLT = connected ? (st.Gamepad.bLeftTrigger / 255.0f) : 0.0f;
        float rawRT = connected ? (st.Gamepad.bRightTrigger / 255.0f) : 0.0f;

        float inLX = tuning.swapSticks ? rawRX : rawLX, inLY = tuning.swapSticks ? rawRY : rawLY;
        float inRX = tuning.swapSticks ? rawLX : rawRX, inRY = tuning.swapSticks ? rawLY : rawRY;
        float procLX = 0.0f, procLY = 0.0f, procRX = 0.0f, procRY = 0.0f;
        process_stick(inLX, inLY, tuning.lInner, tuning.lOuter, tuning.lCurve, tuning.lGamma, tuning.lInvX, tuning.lInvY, &procLX, &procLY);
        process_stick(inRX, inRY, tuning.rInner, tuning.rOuter, tuning.rCurve, tuning.rGamma, tuning.rInvX, tuning.rInvY, &procRX, &procRY);
        float procLT = process_trigger(rawLT, tuning.ltDead, tuning.ltHair);
        float procRT = process_trigger(rawRT, tuning.rtDead, tuning.rtHair);

        /* ---- Poll Live K617 Keys for UI Tester, Reactive Effects & Idle Wake ---- */
        uint64_t newKeyMask = 0;
        for (int k = 0; k < K617_KEYS; k++) {
            int vk = K617_VK[k];
            int down = (vk > 0 && (GetAsyncKeyState(vk) & 0x8000)) ? 1 : 0;
            if (down) {
                newKeyMask |= (1ULL << k);
                g_lastKbdActivity = tNow;
                if (g_kbdSleeping) { g_kbdSleeping = 0; kbdRgb.dirty = 1; }
                g_keyHeat[k] = 1.0f;
                if (!g_keyPrevDown[k]) {
                    /* Spawn Ripple */
                    g_ripples[g_rippleCursor].active = 1;
                    g_ripples[g_rippleCursor].col = K617_CX[k];
                    g_ripples[g_rippleCursor].row = K617_CY[k];
                    g_ripples[g_rippleCursor].radius = 0.0f;
                    g_ripples[g_rippleCursor].life = 1.0f;
                    g_rippleCursor = (g_rippleCursor + 1) % MAX_RIPPLES;
                    /* Spawn Crosshair Line */
                    g_lines[g_lineCursor].active = 1;
                    g_lines[g_lineCursor].row = K617_ROW[k];
                    g_lines[g_lineCursor].col = K617_CX[k];
                    g_lines[g_lineCursor].life = 1.0f;
                    g_lineCursor = (g_lineCursor + 1) % MAX_LINES;
                    /* Spawn 6 Explosion Sparks */
                    for (int sp = 0; sp < 6; sp++) {
                        float ang = frand_range(0.0f, (float)(M_PI * 2.0));
                        float svel = frand_range(2.0f, 6.0f);
                        Spark *sk = &g_sparks[g_sparkCursor];
                        sk->active = 1; sk->x = K617_CX[k]; sk->y = K617_CY[k];
                        sk->vx = cosf(ang) * svel; sk->vy = sinf(ang) * svel; sk->life = 1.0f;
                        int pick = sp % 3;
                        if (pick == 0) { sk->r = kbdRgb.r1; sk->g = kbdRgb.g1; sk->b = kbdRgb.b1; }
                        else if (pick == 1) { sk->r = kbdRgb.r2; sk->g = kbdRgb.g2; sk->b = kbdRgb.b2; }
                        else { sk->r = kbdRgb.r3; sk->g = kbdRgb.g3; sk->b = kbdRgb.b3; }
                        g_sparkCursor = (g_sparkCursor + 1) % MAX_SPARKS;
                    }
                }
            } else if (g_keyHeat[k] > 0.0f) {
                g_keyHeat[k] -= (float)(dt * 2.0 * kbdRgb.speed);
                if (g_keyHeat[k] < 0.0f) g_keyHeat[k] = 0.0f;
            }
            g_keyPrevDown[k] = down;
        }
        g_keyPressedMask = newKeyMask;

        /* ---- Keyboard Macro Hotkey Triggers (works with F6/F7/F8/F9 & any key!) ---- */
        if (InterlockedCompareExchange(&g_injectingInput, 0, 0) == 0) {
            int ctrlDown = (GetAsyncKeyState(VK_CONTROL) & 0x8000) ? 1 : 0;
            int altDown  = (GetAsyncKeyState(VK_MENU) & 0x8000) ? 1 : 0;
            int shiftDown = (GetAsyncKeyState(VK_SHIFT) & 0x8000) ? 1 : 0;
            EnterCriticalSection(&g_lock);
            for (int i = 0; i < MAX_KBD_BINDS; i++) {
                KbdMacroBind *kb = &g_kbdBinds[i];
                if (!kb->active || kb->triggerVk <= 0) continue;
                int keyDown = (GetAsyncKeyState(kb->triggerVk) & 0x8000) ? 1 : 0;
                int modOk = 1;
                if ((kb->modMask & 1) && !ctrlDown) modOk = 0;
                if ((kb->modMask & 2) && !altDown) modOk = 0;
                if ((kb->modMask & 4) && !shiftDown) modOk = 0;
                int activeNow = (keyDown && modOk) ? 1 : 0;
                int prev = kb->prevDown;
                kb->prevDown = activeNow;
                if (kb->action.turboHz > 0 && kb->action.actionType != 4 && kb->action.actionType != 5) {
                    if (activeNow) {
                        double halfP = 0.5 / (double)kb->action.turboHz;
                        if (tNow >= kb->turboTimer) {
                            kb->turboState = !kb->turboState;
                            exec_bind(&kb->action, kb->turboState);
                            kb->turboTimer = tNow + halfP;
                        }
                    } else if (kb->turboState) { exec_bind(&kb->action, 0); kb->turboState = 0; }
                } else if (activeNow != prev) {
                    exec_bind(&kb->action, activeNow);
                }
            }
            LeaveCriticalSection(&g_lock);
        }

        /* ---- Desktop Mode Combo Toggle ---- */
        if (connected && desktop.comboToggle) {
            int bothHeld = ((st.Gamepad.wButtons & XBTN_BACK) && (st.Gamepad.wButtons & XBTN_START));
            if (bothHeld) {
                if (comboHoldStart == 0.0) comboHoldStart = tNow;
                else if (!comboTriggered && (tNow - comboHoldStart) >= 0.45) {
                    comboTriggered = 1;
                    EnterCriticalSection(&g_lock);
                    g_desktop.enabled = !g_desktop.enabled;
                    desktop.enabled = g_desktop.enabled;
                    g_rumblePattern = 0;
                    g_rumbleLeft = desktop.enabled ? 38000 : 18000;
                    g_rumbleRight = desktop.enabled ? 48000 : 24000;
                    g_rumbleEndTime = tNow + (desktop.enabled ? 0.16 : 0.09);
                    LeaveCriticalSection(&g_lock);
                    printf("{\"type\":\"desktop_toggle\",\"enabled\":%s}\n", desktop.enabled ? "true" : "false");
                    fflush(stdout);
                }
            } else { comboHoldStart = 0.0; comboTriggered = 0; }
        }

        /* ---- Desktop Mode OR Controller Binds ---- */
        if (connected && desktop.enabled) {
            float lmag = sqrtf(procLX * procLX + procLY * procLY);
            if (lmag > 0.01f) {
                float speedMult = 1.0f;
                if (procLT > 0.2f) speedMult *= (1.0f - 0.65f * procLT);
                if (procRT > 0.2f) speedMult *= (1.0f + 1.4f * procRT);
                float curveMag = powf(lmag, desktop.accel);
                mouseAccX += (double)((procLX / lmag) * curveMag * desktop.cursorSpeed * speedMult) * dt;
                mouseAccY += (double)((-procLY / lmag) * curveMag * desktop.cursorSpeed * speedMult) * dt;
                int dx = (int)mouseAccX, dy = (int)mouseAccY;
                if (dx != 0 || dy != 0) { mouseAccX -= dx; mouseAccY -= dy; send_mouse_move(dx, dy); }
            }
            if (fabsf(procRY) > 0.08f) {
                scrollAccY += (double)(procRY * desktop.scrollSpeed * 120.0f) * dt;
                int sy = (int)scrollAccY;
                if (abs(sy) >= 15) { scrollAccY -= sy; send_mouse_wheel(sy, 0); }
            }
            if (fabsf(procRX) > 0.12f) {
                scrollAccX += (double)(procRX * desktop.scrollSpeed * 120.0f) * dt;
                int sx = (int)scrollAccX;
                if (abs(sx) >= 15) { scrollAccX -= sx; send_mouse_wheel(sx, 1); }
            }
            for (int b = 0; b < 14; b++) {
                int pressed = (st.Gamepad.wButtons & BTN_MASKS[b]) ? 1 : 0;
                if (pressed != deskBtnPrev[b]) {
                    deskBtnPrev[b] = pressed;
                    switch (b) {
                        case 10: send_mouse_btn(1, pressed); break;
                        case 11: send_mouse_btn(2, pressed); break;
                        case 12: send_mouse_btn(3, pressed); break;
                        case 13: if (pressed) { send_key_vk(VK_MEDIA_PLAY_PAUSE, 1); send_key_vk(VK_MEDIA_PLAY_PAUSE, 0); } break;
                        case 8:  if (pressed) { send_key_vk(VK_BROWSER_BACK, 1); send_key_vk(VK_BROWSER_BACK, 0); } break;
                        case 9:  if (pressed) { send_key_vk(VK_BROWSER_FORWARD, 1); send_key_vk(VK_BROWSER_FORWARD, 0); } break;
                        case 0:  if (pressed) { send_key_vk(VK_VOLUME_UP, 1); send_key_vk(VK_VOLUME_UP, 0); volRepeatTimer = tNow + 0.30; } break;
                        case 1:  if (pressed) { send_key_vk(VK_VOLUME_DOWN, 1); send_key_vk(VK_VOLUME_DOWN, 0); volRepeatTimer = tNow + 0.30; } break;
                        case 2:  if (pressed) { send_key_vk(VK_MEDIA_PREV_TRACK, 1); send_key_vk(VK_MEDIA_PREV_TRACK, 0); } break;
                        case 3:  if (pressed) { send_key_vk(VK_MEDIA_NEXT_TRACK, 1); send_key_vk(VK_MEDIA_NEXT_TRACK, 0); } break;
                        case 6:  if (pressed) { send_key_vk(VK_VOLUME_MUTE, 1); send_key_vk(VK_VOLUME_MUTE, 0); } break;
                        case 7:  if (pressed) { send_key_vk(VK_LWIN, 1); send_key_vk(VK_TAB, 1); send_key_vk(VK_TAB, 0); send_key_vk(VK_LWIN, 0); } break;
                        default: break;
                    }
                }
            }
            if (deskBtnPrev[0] && tNow >= volRepeatTimer) { send_key_vk(VK_VOLUME_UP, 1); send_key_vk(VK_VOLUME_UP, 0); volRepeatTimer = tNow + 0.08; }
            else if (deskBtnPrev[1] && tNow >= volRepeatTimer) { send_key_vk(VK_VOLUME_DOWN, 1); send_key_vk(VK_VOLUME_DOWN, 0); volRepeatTimer = tNow + 0.08; }
        } else {
            if (deskBtnPrev[10]) { send_mouse_btn(1, 0); deskBtnPrev[10] = 0; }
            if (deskBtnPrev[11]) { send_mouse_btn(2, 0); deskBtnPrev[11] = 0; }
            if (deskBtnPrev[12]) { send_mouse_btn(3, 0); deskBtnPrev[12] = 0; }
            if (connected) {
                EnterCriticalSection(&g_lock);
                ButtonBind localBinds[MAX_BTNS];
                memcpy(localBinds, g_binds, sizeof(localBinds));
                LeaveCriticalSection(&g_lock);
                for (int b = 0; b < MAX_BTNS; b++) {
                    int pressed = (b < 14) ? ((st.Gamepad.wButtons & BTN_MASKS[b]) ? 1 : 0) : (b == 14 ? (procLT >= 0.5f) : (procRT >= 0.5f));
                    int prev = g_btnPrev[b];
                    g_btnPrev[b] = pressed;
                    ButtonBind *bind = &localBinds[b];
                    if (bind->actionType == 0) continue;
                    if (bind->turboHz > 0 && bind->actionType != 4 && bind->actionType != 5) {
                        if (bind->turboToggle) {
                            if (pressed && !prev) {
                                g_turboLatched[b] = !g_turboLatched[b];
                                if (!g_turboLatched[b] && g_turboHeldState[b]) { exec_bind(bind, 0); g_turboHeldState[b] = 0; }
                            }
                        } else {
                            g_turboLatched[b] = pressed;
                            if (!pressed && g_turboHeldState[b]) { exec_bind(bind, 0); g_turboHeldState[b] = 0; }
                        }
                        if (g_turboLatched[b]) {
                            double halfP = 0.5 / (double)bind->turboHz;
                            if (tNow >= g_turboTimer[b]) {
                                g_turboHeldState[b] = !g_turboHeldState[b];
                                exec_bind(bind, g_turboHeldState[b]);
                                g_turboTimer[b] = tNow + halfP;
                            }
                        }
                    } else if (pressed != prev) exec_bind(bind, pressed);
                }
            }
        }

        /* ---- Rumble Pattern & Keepalive ---- */
        WORD curL = 0, curR = 0;
        EnterCriticalSection(&g_lock);
        if (g_rumblePattern != 0) {
            double pt = tNow - g_patternStart;
            if (g_rumblePattern == 1) { if (fmod(pt, 0.5) < 0.18) { curL = 45000; curR = 45000; } if (pt > 3.0) g_rumblePattern = 0; }
            else if (g_rumblePattern == 2) { double cyc = fmod(pt, 0.9); if (cyc < 0.12) { curL = 52000; curR = 25000; } else if (cyc >= 0.22 && cyc < 0.34) { curL = 36000; curR = 48000; } if (pt > 4.5) g_rumblePattern = 0; }
            else if (g_rumblePattern == 3) { curL = (WORD)((0.5f + 0.5f * sinf((float)pt * 4.5f)) * 58000.0f); curR = (WORD)((0.5f + 0.5f * cosf((float)pt * 4.5f)) * 58000.0f); if (pt > 4.0) g_rumblePattern = 0; }
            else if (g_rumblePattern == 4) { float ramp = (float)(pt / 3.0); if (ramp > 1.0f) ramp = 1.0f; curL = (WORD)(ramp * 62000.0f); curR = (WORD)(powf(ramp, 1.5f) * 65535.0f); if (pt > 3.2) g_rumblePattern = 0; }
        } else {
            if (g_rumbleEndTime > 0.0 && tNow >= g_rumbleEndTime) { g_rumbleLeft = 0; g_rumbleRight = 0; g_rumbleEndTime = 0.0; }
            curL = g_rumbleLeft; curR = g_rumbleRight;
        }
        LeaveCriticalSection(&g_lock);

        WORD scaledL = (g_rumblePattern != 0) ? (WORD)(curL * tuning.rumbleScale) : curL;
        WORD scaledR = (g_rumblePattern != 0) ? (WORD)(curR * tuning.rumbleScale) : curR;
        /* Bas-Haptik (Audio-to-Rumble): mix low-frequency WASAPI bass into heavy motor when manual rumble is idle */
        if (connected && g_audioRumbleEn && scaledL == 0 && scaledR == 0) {
            float bass = (g_audioLevels[0] + g_audioLevels[1] + g_audioLevels[2]) / 3.0f;
            if (bass > g_audioRumbleThresh) {
                float norm = (bass - g_audioRumbleThresh) / (1.0f - g_audioRumbleThresh + 0.01f);
                if (norm > 1.0f) norm = 1.0f;
                scaledL = (WORD)(norm * g_audioRumbleStrength * 52000.0f * tuning.rumbleScale);
                scaledR = (WORD)(norm * g_audioRumbleStrength * 18000.0f * tuning.rumbleScale);
            }
        }
        int rumbleChanged = (scaledL != prevAppliedL || scaledR != prevAppliedR);
        int rumbleKeepalive = ((scaledL > 0 || scaledR > 0) && (tNow - lastRumbleRefresh >= 0.15));
        if (connected && (rumbleChanged || rumbleKeepalive)) {
            apply_rumble_hw(slot, scaledL, scaledR);
            prevAppliedL = scaledL; prevAppliedR = scaledR; lastRumbleRefresh = tNow;
        } else if (!connected) { prevAppliedL = 0; prevAppliedR = 0; }

        /* ---- Redragon K617 Full 28-Effect Engine + Smart Status LED Overlays ---- */
        g_audioWanted = (kbdRgb.mode == 24 || kbdRgb.mode == 25 || kbdRgb.mode == 26 || g_audioRumbleEn) ? 1 : 0;
        if (g_hw.foundK617 && kbdRgb.mode != 0) {
            if (kbdRgb.idleMinutes > 0 && (tNow - g_lastKbdActivity) > (double)kbdRgb.idleMinutes * 60.0) {
                if (!g_kbdSleeping) {
                    g_kbdSleeping = 1;
                    unsigned char zeros[K617_KEYS][3];
                    memset(zeros, 0, sizeof(zeros));
                    k617_send_frame(zeros);
                }
            } else {
                int isStaticMode = (kbdRgb.mode == 1 || kbdRgb.mode == 2 || kbdRgb.mode == 23);
                double fInterval = isStaticMode ? 1.5 : (kbdRgb.mode == 27 ? 0.05 : (1.0 / (double)(kbdRgb.targetFps > 0 ? kbdRgb.targetFps : 35)));
                if (kbdRgb.dirty || lastStaticSentMode != kbdRgb.mode || (tNow - lastRgbFrame) >= fInterval) {
                    float fdt = (float)(tNow - lastRgbFrame);
                    if (fdt > 0.1f || fdt < 0.005f) fdt = (float)fInterval;
                    lastRgbFrame = tNow;
                    lastStaticSentMode = kbdRgb.mode;

                    if (kbdRgb.mode == 27) {
                        ambilight_capture_frame();
                    }

                    unsigned char frame[K617_KEYS][3];
                    memset(frame, 0, sizeof(frame));
                    float b = kbdRgb.brightness / 100.0f;
                    float spd = kbdRgb.speed;
                    float elapsed = (float)(tNow - tStart);

                    /* Pre-step stateful dynamic modes */
                    if (kbdRgb.mode == 8) { /* reactive_ripple */
                        for (int r = 0; r < MAX_RIPPLES; r++) {
                            if (!g_ripples[r].active) continue;
                            g_ripples[r].radius += fdt * 9.0f * spd;
                            g_ripples[r].life -= fdt * 1.6f * spd;
                            if (g_ripples[r].life <= 0.0f) g_ripples[r].active = 0;
                        }
                    } else if (kbdRgb.mode == 10) { /* reactive_line */
                        for (int l = 0; l < MAX_LINES; l++) {
                            if (!g_lines[l].active) continue;
                            g_lines[l].life -= fdt * 2.2f * spd;
                            if (g_lines[l].life <= 0.0f) g_lines[l].active = 0;
                        }
                    } else if (kbdRgb.mode == 11) { /* reactive_explosion */
                        for (int s = 0; s < MAX_SPARKS; s++) {
                            if (!g_sparks[s].active) continue;
                            g_sparks[s].x += g_sparks[s].vx * fdt * spd;
                            g_sparks[s].y += g_sparks[s].vy * fdt * spd;
                            g_sparks[s].life -= fdt * 2.0f * spd;
                            if (g_sparks[s].life <= 0.0f || g_sparks[s].x < 0 || g_sparks[s].x > 15 || g_sparks[s].y < 0 || g_sparks[s].y > 5)
                                g_sparks[s].active = 0;
                        }
                    } else if (kbdRgb.mode == 12) { /* matrix */
                        for (int c = 0; c < 14; c++) {
                            g_matrixRow[c] += fdt * g_matrixSpd[c] * spd;
                            if (g_matrixRow[c] > 6.0f) { g_matrixRow[c] = frand_range(-4.0f, 0.0f); g_matrixSpd[c] = frand_range(2.5f, 6.0f); }
                        }
                    } else if (kbdRgb.mode == 13) { /* fire */
                        for (int x = 0; x < 14; x++) g_fireGrid[4][x] = frand_range(0.7f, 1.0f);
                        for (int y = 3; y >= 0; y--) {
                            for (int x = 0; x < 14; x++) {
                                float fl = g_fireGrid[y+1][(x + 13) % 14];
                                float fm = g_fireGrid[y+1][x];
                                float fr = g_fireGrid[y+1][(x + 1) % 14];
                                float heat = (fl + fm * 2.0f + fr) * 0.25f - frand_range(0.12f, 0.24f) / (spd > 0.3f ? spd : 0.3f);
                                g_fireGrid[y][x] = heat > 0.0f ? heat : 0.0f;
                            }
                        }
                    } else if (kbdRgb.mode == 14) { /* cyberpunk_glitch */
                        g_glitchTimer += fdt * spd;
                        if (g_glitchTimer > 0.12f) {
                            g_glitchTimer = 0.0f;
                            static const unsigned char pal[4][3] = {{0,240,255},{255,0,128},{255,230,0},{10,15,25}};
                            for (int k = 0; k < K617_KEYS; k++) {
                                if (frand01() < 0.25f) {
                                    int pi = rand() % 4;
                                    g_glitchCol[k][0] = pal[pi][0]; g_glitchCol[k][1] = pal[pi][1]; g_glitchCol[k][2] = pal[pi][2];
                                }
                            }
                        }
                    } else if (kbdRgb.mode == 15) {
                        g_policeTimer += fdt * 7.0f * spd;
                    } else if (kbdRgb.mode == 19) {
                        g_heartbeatX = fmodf(g_heartbeatX + fdt * 14.0f * spd, 17.0f);
                    } else if (kbdRgb.mode == 20) {
                        g_radarAngle = fmodf(g_radarAngle + fdt * 3.5f * spd, (float)(M_PI * 2.0));
                    } else if (kbdRgb.mode == 21) {
                        for (int bi = 0; bi < 3; bi++) {
                            g_blobs[bi].x += g_blobs[bi].vx * fdt * spd;
                            g_blobs[bi].y += g_blobs[bi].vy * fdt * spd;
                            if (g_blobs[bi].x < 1.0f || g_blobs[bi].x > 14.0f) g_blobs[bi].vx *= -1.0f;
                            if (g_blobs[bi].y < 0.5f || g_blobs[bi].y > 4.5f) g_blobs[bi].vy *= -1.0f;
                        }
                    }

                    float ctrlEnergy = 0.0f;
                    if (kbdRgb.mode == 22) {
                        float stickE = fmaxf(sqrtf(rawLX*rawLX + rawLY*rawLY), sqrtf(rawRX*rawRX + rawRY*rawRY));
                        float trigE = fmaxf(rawLT, rawRT);
                        float btnE = (st.Gamepad.wButtons != 0) ? 0.9f : 0.0f;
                        float rumE = fmaxf(scaledL / 65535.0f, scaledR / 65535.0f);
                        ctrlEnergy = fminf(1.0f, fmaxf(fmaxf(stickE, trigE), fmaxf(btnE, rumE)));
                    }

                    for (int i = 0; i < K617_KEYS; i++) {
                        float cx = K617_CX[i], cy = K617_CY[i];
                        int r = 0, g = 0, bv = 0;

                        switch (kbdRgb.mode) {
                            case 1: /* static */
                                r = (int)(kbdRgb.r1 * b); g = (int)(kbdRgb.g1 * b); bv = (int)(kbdRgb.b1 * b);
                                break;
                            case 2: /* per_key */
                                r = (int)(kbdRgb.perKey[i][0] * b); g = (int)(kbdRgb.perKey[i][1] * b); bv = (int)(kbdRgb.perKey[i][2] * b);
                                break;
                            case 3: { /* rainbow_wave */
                                float coord = (kbdRgb.direction == 1) ? (-cx * 0.07f) : (kbdRgb.direction == 2) ? (-cy * 0.2f) : (kbdRgb.direction == 3) ? (cy * 0.2f) : (cx * 0.06f + cy * 0.03f);
                                hsv_to_rgb(coord - elapsed * 0.3f * spd, 1.0f, b, &r, &g, &bv);
                                break;
                            }
                            case 4: /* rainbow_spiral */
                                hsv_to_rgb((K617_ANGLE[i] / (float)(2.0 * M_PI) + K617_DIST[i] * 0.08f) - elapsed * 0.4f * spd, 1.0f, b, &r, &g, &bv);
                                break;
                            case 5: /* color_cycle */
                                hsv_to_rgb(elapsed * 0.2f * spd, 1.0f, b, &r, &g, &bv);
                                break;
                            case 6: { /* gradient_sweep (3 colors!) */
                                float phase = (sinf(elapsed * 1.5f * spd) + 1.0f) * 0.5f;
                                float t = fmodf(cx / 15.0f + phase, 1.0f);
                                if (t < 0.5f) {
                                    float f = t * 2.0f;
                                    r = (int)((kbdRgb.r1 * (1-f) + kbdRgb.r2 * f) * b);
                                    g = (int)((kbdRgb.g1 * (1-f) + kbdRgb.g2 * f) * b);
                                    bv = (int)((kbdRgb.b1 * (1-f) + kbdRgb.b2 * f) * b);
                                } else {
                                    float f = (t - 0.5f) * 2.0f;
                                    r = (int)((kbdRgb.r2 * (1-f) + kbdRgb.r3 * f) * b);
                                    g = (int)((kbdRgb.g2 * (1-f) + kbdRgb.g3 * f) * b);
                                    bv = (int)((kbdRgb.b2 * (1-f) + kbdRgb.b3 * f) * b);
                                }
                                break;
                            }
                            case 7: { /* breathing */
                                float p = (sinf(elapsed * 2.0f * spd) + 1.0f) * 0.5f;
                                r = (int)((kbdRgb.r1 * p + kbdRgb.r2 * (1-p)) * b);
                                g = (int)((kbdRgb.g1 * p + kbdRgb.g2 * (1-p)) * b);
                                bv = (int)((kbdRgb.b1 * p + kbdRgb.b2 * (1-p)) * b);
                                break;
                            }
                            case 8: { /* reactive_ripple */
                                float rf = kbdRgb.r2 * 0.06f * b, gf = kbdRgb.g2 * 0.06f * b, bf = kbdRgb.b2 * 0.06f * b;
                                for (int rp = 0; rp < MAX_RIPPLES; rp++) {
                                    if (!g_ripples[rp].active) continue;
                                    float dist = sqrtf((cx - g_ripples[rp].col)*(cx - g_ripples[rp].col) + ((cy - g_ripples[rp].row)*1.6f)*((cy - g_ripples[rp].row)*1.6f));
                                    float diff = fabsf(dist - g_ripples[rp].radius);
                                    if (diff < 1.3f) {
                                        float inten = (1.0f - diff / 1.3f) * g_ripples[rp].life * b;
                                        rf += kbdRgb.r1 * inten; gf += kbdRgb.g1 * inten; bf += kbdRgb.b1 * inten;
                                    }
                                }
                                r = (int)rf; g = (int)gf; bv = (int)bf;
                                break;
                            }
                            case 9: { /* reactive_single */
                                float h = g_keyHeat[i];
                                if (h > 0.0f) { r = (int)(kbdRgb.r1 * h * b); g = (int)(kbdRgb.g1 * h * b); bv = (int)(kbdRgb.b1 * h * b); }
                                else { r = (int)(kbdRgb.r2 * 0.05f * b); g = (int)(kbdRgb.g2 * 0.05f * b); bv = (int)(kbdRgb.b2 * 0.05f * b); }
                                break;
                            }
                            case 10: { /* reactive_line */
                                float rf = kbdRgb.r2 * 0.05f * b, gf = kbdRgb.g2 * 0.05f * b, bf = kbdRgb.b2 * 0.05f * b;
                                for (int li = 0; li < MAX_LINES; li++) {
                                    if (!g_lines[li].active) continue;
                                    float rd = fabsf((float)K617_ROW[i] - (float)g_lines[li].row);
                                    float cd = fabsf(cx - g_lines[li].col);
                                    float inten = 0.0f;
                                    if (rd < 0.5f) inten = fmaxf(inten, (1.0f - cd / 15.0f) * g_lines[li].life * b);
                                    if (cd < 0.8f) inten = fmaxf(inten, (1.0f - rd / 5.0f) * g_lines[li].life * b);
                                    if (inten > 0.0f) { rf += kbdRgb.r1 * inten; gf += kbdRgb.g1 * inten; bf += kbdRgb.b1 * inten; }
                                }
                                r = (int)rf; g = (int)gf; bv = (int)bf;
                                break;
                            }
                            case 11: { /* reactive_explosion */
                                float rf = kbdRgb.r2 * 0.05f * b, gf = kbdRgb.g2 * 0.05f * b, bf = kbdRgb.b2 * 0.05f * b;
                                for (int s = 0; s < MAX_SPARKS; s++) {
                                    if (!g_sparks[s].active) continue;
                                    float dist = sqrtf((cx - g_sparks[s].x)*(cx - g_sparks[s].x) + ((cy - g_sparks[s].y)*1.5f)*((cy - g_sparks[s].y)*1.5f));
                                    if (dist < 1.0f) {
                                        float fade = (1.0f - dist) * g_sparks[s].life * b;
                                        rf += g_sparks[s].r * fade; gf += g_sparks[s].g * fade; bf += g_sparks[s].b * fade;
                                    }
                                }
                                r = (int)rf; g = (int)gf; bv = (int)bf;
                                break;
                            }
                            case 12: { /* matrix */
                                float dist = g_matrixRow[K617_COLIDX[i]] - (float)K617_ROW[i];
                                if (dist >= 0.0f && dist < 0.7f) { r = (int)(220*b); g = (int)(255*b); bv = (int)(220*b); }
                                else if (dist >= 0.7f && dist < 3.2f) { float f = 1.0f - (dist - 0.7f) / 2.5f; g = (int)(255*f*b); bv = (int)(45*f*b); }
                                break;
                            }
                            case 13: { /* fire */
                                float heat = g_fireGrid[K617_ROW[i]][K617_COLIDX[i]];
                                if (heat < 0.3f) { r = (int)(heat / 0.3f * 180 * b); }
                                else if (heat < 0.7f) { float f = (heat - 0.3f) / 0.4f; r = (int)(255 * b); g = (int)(f * 180 * b); }
                                else { float f = (heat - 0.7f) / 0.3f; r = (int)(255 * b); g = (int)((180 + f * 75) * b); bv = (int)(f * 140 * b); }
                                break;
                            }
                            case 14: /* cyberpunk_glitch */
                                r = (int)(g_glitchCol[i][0] * b); g = (int)(g_glitchCol[i][1] * b); bv = (int)(g_glitchCol[i][2] * b);
                                break;
                            case 15: { /* police_lights */
                                int side = ((int)g_policeTimer) % 4;
                                if ((side == 0 || side == 1) && cx < 7.5f) r = (int)(255 * b);
                                else if ((side == 2 || side == 3) && cx >= 7.5f) bv = (int)(255 * b);
                                break;
                            }
                            case 16: { /* aurora */
                                float t = (sinf(cx * 0.35f + elapsed * 1.5f * spd) + cosf(cy * 0.8f - elapsed * 1.2f * spd) + 2.0f) * 0.25f;
                                if (t < 0.5f) { float f = t * 2.0f; g = (int)((220 + 35*f)*b); bv = (int)(120*f*b); }
                                else { float f = (t - 0.5f) * 2.0f; r = (int)(140*f*b); g = (int)(255*(1-f)*b); bv = (int)((120 + 135*f)*b); }
                                break;
                            }
                            case 17: { /* ocean_tide */
                                float t = (sinf(cx * 0.4f - elapsed * 2.2f * spd) + 1.0f) * 0.5f;
                                if (t < 0.7f) { float f = t / 0.7f; r = (int)(5*f*b); g = (int)((40 + 100*f)*b); bv = (int)((140 + 115*f)*b); }
                                else { float f = (t - 0.7f) / 0.3f; r = (int)((5 + 230*f)*b); g = (int)((140 + 115*f)*b); bv = (int)(255*b); }
                                break;
                            }
                            case 18: { /* starlight */
                                if (g_stars[i] <= 0.0f && frand01() < 0.025f * spd) g_stars[i] = 1.0f;
                                else if (g_stars[i] > 0.0f) g_stars[i] = fmaxf(0.0f, g_stars[i] - fdt * 1.6f * spd);
                                float sv = g_stars[i];
                                if (sv > 0.0f) {
                                    r = (int)((kbdRgb.r1 * sv + kbdRgb.r3 * (1-sv)) * b * sv);
                                    g = (int)((kbdRgb.g1 * sv + kbdRgb.g3 * (1-sv)) * b * sv);
                                    bv = (int)((kbdRgb.b1 * sv + kbdRgb.b3 * (1-sv)) * b * sv);
                                } else { r = (int)(kbdRgb.r1*0.05f*b); g = (int)(kbdRgb.g1*0.05f*b); bv = (int)(kbdRgb.b1*0.05f*b); }
                                break;
                            }
                            case 19: { /* heartbeat */
                                float dist = g_heartbeatX - cx;
                                if (dist >= 0.0f && dist < 3.0f) { float f = 1.0f - dist / 3.0f; r = (int)(255*f*b); g = (int)(20*f*b); bv = (int)(60*f*b); }
                                else { r = (int)(30*b); g = (int)(5*b); bv = (int)(10*b); }
                                break;
                            }
                            case 20: { /* radar */
                                float diff = fmodf(g_radarAngle - K617_ANGLE[i] + (float)(M_PI * 4.0), (float)(M_PI * 2.0));
                                if (diff < 1.2f) { float f = (1.0f - diff / 1.2f) * b; g = (int)(255*f); bv = (int)(100*f); }
                                else { g = (int)(15*b); bv = (int)(10*b); }
                                break;
                            }
                            case 21: { /* lava_lamp */
                                float tf = 0.0f;
                                for (int bi = 0; bi < 3; bi++) {
                                    float d = sqrtf((cx - g_blobs[bi].x)*(cx - g_blobs[bi].x) + ((cy - g_blobs[bi].y)*1.6f)*((cy - g_blobs[bi].y)*1.6f));
                                    if (d < g_blobs[bi].rad) tf += (1.0f - d / g_blobs[bi].rad);
                                }
                                float t = tf > 1.0f ? 1.0f : tf;
                                r = (int)((kbdRgb.r1 * t + kbdRgb.r2 * (1-t)) * t * b);
                                g = (int)((kbdRgb.g1 * t + kbdRgb.g2 * (1-t)) * t * b);
                                bv = (int)((kbdRgb.b1 * t + kbdRgb.b2 * (1-t)) * t * b);
                                break;
                            }
                            case 22: { /* Shooter III Controller Sync */
                                float breath = 0.16f + 0.10f * sinf(elapsed * 2.0f);
                                float mix = fminf(1.0f, breath + ctrlEnergy * 0.88f);
                                r = (int)((kbdRgb.r2 + (kbdRgb.r1 - kbdRgb.r2) * mix) * b);
                                g = (int)((kbdRgb.g2 + (kbdRgb.g1 - kbdRgb.g2) * mix) * b);
                                bv = (int)((kbdRgb.b2 + (kbdRgb.b1 - kbdRgb.b2) * mix) * b);
                                break;
                            }
                            case 24: { /* WASAPI Audio Bars (14-band live equalizer!) */
                                float lvl = g_audioLevels[K617_COLIDX[i]];
                                float thresh = (4.0f - (float)K617_ROW[i]) * 0.2f;
                                if (lvl >= thresh) {
                                    float nh = (4.0f - (float)K617_ROW[i]) * 0.25f;
                                    if (nh < 0.5f) {
                                        float f = nh * 2.0f;
                                        r = (int)((kbdRgb.r2 * (1-f) + kbdRgb.r1 * f) * b);
                                        g = (int)((kbdRgb.g2 * (1-f) + kbdRgb.g1 * f) * b);
                                        bv = (int)((kbdRgb.b2 * (1-f) + kbdRgb.b1 * f) * b);
                                    } else {
                                        float f = (nh - 0.5f) * 2.0f;
                                        r = (int)((kbdRgb.r1 * (1-f) + kbdRgb.r3 * f) * b);
                                        g = (int)((kbdRgb.g1 * (1-f) + kbdRgb.g3 * f) * b);
                                        bv = (int)((kbdRgb.b1 * (1-f) + kbdRgb.b3 * f) * b);
                                    }
                                } else {
                                    r = (int)(kbdRgb.r2 * 0.08f * b);
                                    g = (int)(kbdRgb.g2 * 0.08f * b);
                                    bv = (int)(kbdRgb.b2 * 0.08f * b);
                                }
                                break;
                            }
                            case 25: { /* WASAPI Audio Bass Pulse */
                                float pk = g_audioPeak;
                                float inten = pk * b;
                                int hr = 0, hg = 0, hb = 0;
                                hsv_to_rgb(elapsed * 0.15f, 1.0f, inten, &hr, &hg, &hb);
                                r = clamp255(hr + (int)(kbdRgb.r1 * 0.08f * b));
                                g = clamp255(hg + (int)(kbdRgb.g1 * 0.08f * b));
                                bv = clamp255(hb + (int)(kbdRgb.b1 * 0.08f * b));
                                break;
                            }
                            case 26: { /* WASAPI Audio Radial Wave */
                                float rad = g_audioPeak * 8.5f;
                                float diff = fabsf(K617_DIST[i] - rad);
                                if (diff < 1.9f) {
                                    float val = (1.0f - diff / 1.9f) * b;
                                    r = (int)(kbdRgb.r1 * val); g = (int)(kbdRgb.g1 * val); bv = (int)(kbdRgb.b1 * val);
                                } else {
                                    r = (int)(kbdRgb.r2 * 0.08f * b); g = (int)(kbdRgb.g2 * 0.08f * b); bv = (int)(kbdRgb.b2 * 0.08f * b);
                                }
                                break;
                            }
                            case 27: { /* Screen Ambilight */
                                int row = K617_ROW[i];
                                int col = K617_COLIDX[i];
                                r = (int)(g_ambiRgb[row][col][0] * b);
                                g = (int)(g_ambiRgb[row][col][1] * b);
                                bv = (int)(g_ambiRgb[row][col][2] * b);
                                break;
                            }
                            case 28: { /* Sistem Monitörü RGB: Row0 1..0=CPU%, Row1 Q..P=RAM%, Row2 A..L=GPU Temp */
                                float valPct = -1.0f;
                                int slotPos = -1;
                                if (i >= 1 && i <= 10) { slotPos = i - 1; valPct = g_sysCpuPct; }
                                else if (i >= 15 && i <= 24) { slotPos = i - 15; valPct = g_sysRamPct; }
                                else if (i >= 29 && i <= 37) { slotPos = i - 29; valPct = fminf(100.0f, fmaxf(0.0f, (g_sysGpuTemp - 30.0f) * 1.8f)); }
                                if (slotPos >= 0 && valPct >= 0.0f) {
                                    float thresh = (slotPos + 0.5f) * 10.0f;
                                    if (valPct >= thresh) {
                                        if (valPct < 55.0f) { r = (int)(34 * b); g = (int)(220 * b); bv = (int)(110 * b); }
                                        else if (valPct < 80.0f) { r = (int)(255 * b); g = (int)(155 * b); bv = (int)(25 * b); }
                                        else { r = (int)(255 * b); g = (int)(45 * b); bv = (int)(35 * b); }
                                    } else {
                                        r = (int)(14 * b); g = (int)(14 * b); bv = (int)(18 * b);
                                    }
                                } else {
                                    r = (int)(kbdRgb.r2 * 0.25f * b);
                                    g = (int)(kbdRgb.g2 * 0.25f * b);
                                    bv = (int)(kbdRgb.b2 * 0.25f * b);
                                }
                                break;
                            }
                            case 23: default: break;
                        }
                        frame[i][0] = (unsigned char)clamp255(r);
                        frame[i][1] = (unsigned char)clamp255(g);
                        frame[i][2] = (unsigned char)clamp255(bv);
                    }

                    /* Smart Status LED Overlays (applied over any RGB mode!) */
                    if (kbdRgb.mode != 23) {
                        if (kbdRgb.statusCaps && (GetKeyState(VK_CAPITAL) & 1)) {
                            frame[28][0] = 255; frame[28][1] = 255; frame[28][2] = 255; /* CAPS bright white */
                        }
                        if (kbdRgb.statusDesk && desktop.enabled) {
                            float p = 0.5f + 0.5f * sinf(elapsed * 6.0f);
                            frame[0][0] = 255; frame[0][1] = (unsigned char)(77 * p); frame[0][2] = (unsigned char)(46 * p); /* ESC pulse */
                        }
                        if (kbdRgb.statusMacro) {
                            int anyLoop = 0;
                            for (int mi = 0; mi < MAX_MACROS; mi++) {
                                if (InterlockedCompareExchange(&g_macroLoopRunning[mi], 0, 0) != 0) { anyLoop = 1; break; }
                            }
                            if (anyLoop) {
                                float p = 0.4f + 0.6f * sinf(elapsed * 10.0f);
                                frame[58][0] = (unsigned char)(255 * p); frame[58][1] = 25; frame[58][2] = 25; /* FN blink */
                            }
                        }
                    }
                    k617_send_frame(frame);
                }
            }
        } else {
            lastStaticSentMode = 0;
        }

        /* ---- Telemetry JSON ---- */
        int btnChanged = connected && (st.Gamepad.wButtons != lastSentButtons);
        int connChanged = (connected != lastConnected);
        if (connChanged || btnChanged || (tNow - lastEmit) >= 0.016) {
            lastEmit = tNow;
            lastSentButtons = st.Gamepad.wButtons;
            lastConnected = connected;

            EnterCriticalSection(&g_lock);
            HardwareInfo hw = g_hw;
            LeaveCriticalSection(&g_lock);

            MouseSnapshot ms;
            mouse_get_snapshot(tNow, &ms);

            printf("{\"type\":\"state\",\"connected\":%s,\"slot\":%d,\"packet\":%lu,"
                   "\"buttons\":%u,"
                   "\"raw\":{\"lx\":%.4f,\"ly\":%.4f,\"rx\":%.4f,\"ry\":%.4f,\"lt\":%.4f,\"rt\":%.4f},"
                   "\"proc\":{\"lx\":%.4f,\"ly\":%.4f,\"rx\":%.4f,\"ry\":%.4f,\"lt\":%.4f,\"rt\":%.4f},"
                   "\"polling\":{\"hz\":%.1f,\"peakHz\":%.1f,\"avgMs\":%.2f,\"minMs\":%.2f},"
                   "\"rumble\":{\"left\":%u,\"right\":%u,\"pattern\":%d},"
                   "\"desktopMode\":%s,"
                   "\"hw\":{\"found\":%s,\"vid\":\"%04X\",\"pid\":\"%04X\",\"fw\":\"v%x.%02x\",\"serial\":",
                   connected ? "true" : "false", slot, (unsigned long)st.dwPacketNumber,
                   (unsigned int)st.Gamepad.wButtons,
                   rawLX, rawLY, rawRX, rawRY, rawLT, rawRT,
                   procLX, procLY, procRX, procRY, procLT, procRT,
                   pollingHz, g_peakHz, avgIntervalMs, (g_minIntervalMs < 900.0 ? g_minIntervalMs : 0.0),
                   (unsigned int)scaledL, (unsigned int)scaledR, g_rumblePattern,
                   desktop.enabled ? "true" : "false",
                   hw.foundFantech ? "true" : "false", hw.vid, hw.pid,
                   (hw.version >> 8) & 0xFF, hw.version & 0xFF);
            print_json_str(hw.serial);
            printf(",\"product\":");
            print_json_str(hw.product);
            printf(",\"vendorHid\":%s},"
                   "\"kbd\":{\"found\":%s,\"vid\":\"%04X\",\"pid\":\"%04X\",\"fw\":\"v%x.%02x\",\"rgbReady\":%s,\"pressedHi\":%u,\"pressedLo\":%u,\"audioPeak\":%.3f},"
                   "\"mouse\":{\"hz\":%.1f,\"peakHz\":%.1f,\"avgMs\":%.2f,\"minMs\":%.2f,\"buttons\":%u,\"clicks\":%u,\"lastGapMs\":%.1f,\"minGapMs\":%.1f,\"dblWarn\":%u,\"countsX\":%lld,\"countsY\":%lld,\"dist\":%.1f,\"wheel\":%d,"
                   "\"found\":%s,\"vid\":\"%04X\",\"pid\":\"%04X\",\"fw\":\"v%x.%02x\",\"product\":",
                   hw.hasVendorHid ? "true" : "false",
                   hw.foundK617 ? "true" : "false", hw.kbdVid, hw.kbdPid,
                   (hw.kbdVer >> 8) & 0xFF, hw.kbdVer & 0xFF,
                   (hw.kbdPath08[0] != '\0') ? "true" : "false",
                   (unsigned int)(g_keyPressedMask >> 32),
                   (unsigned int)(g_keyPressedMask & 0xFFFFFFFFULL),
                   (double)g_audioPeak,
                   ms.hz, ms.peakHz, ms.avgMs, ms.minMs, ms.buttons, ms.clicks,
                   ms.lastClickGapMs, ms.minClickGapMs, ms.doubleClickWarn,
                   ms.countsX, ms.countsY, ms.totalDist, ms.wheelDelta,
                   hw.foundMouse ? "true" : "false", hw.mouseVid, hw.mousePid,
                   (hw.mouseVer >> 8) & 0xFF, hw.mouseVer & 0xFF);
            print_json_str(hw.mouseProduct);
            printf("}}\n");
            fflush(stdout);
        }

        Sleep(1);
    }

    stop_all_macro_loops();
    if (g_mouseHwnd) PostMessageA(g_mouseHwnd, WM_QUIT, 0, 0);
    ambilight_cleanup();
    if (g_activeSlot >= 0) apply_rumble_hw(g_activeSlot, 0, 0);
    if (g_k617Handle != INVALID_HANDLE_VALUE) CloseHandle(g_k617Handle);
    timeEndPeriod(1);
    if (hStdin) CloseHandle(hStdin);
    if (hWasapi) CloseHandle(hWasapi);
    if (hMouse) CloseHandle(hMouse);
    DeleteCriticalSection(&g_mouseLock);
    DeleteCriticalSection(&g_lock);
    return 0;
}
