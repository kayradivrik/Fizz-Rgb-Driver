#define _CRT_SECURE_NO_WARNINGS
#define COBJMACROS
#define INITGUID
#include <windows.h>
#include <mmdeviceapi.h>
#include <audiopolicy.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void get_proc_name(DWORD pid, char *out, size_t len) {
    out[0] = '\0';
    if (pid == 0) { strncpy(out, "Sistem Sesleri", len - 1); return; }
    HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!h) { snprintf(out, len, "PID %lu", (unsigned long)pid); return; }
    char full[512];
    DWORD sz = sizeof(full);
    if (QueryFullProcessImageNameA(h, 0, full, &sz)) {
        const char *sl = strrchr(full, '\\');
        const char *base = sl ? (sl + 1) : full;
        strncpy(out, base, len - 1);
        out[len - 1] = '\0';
        char *dot = strrchr(out, '.');
        if (dot && _stricmp(dot, ".exe") == 0) *dot = '\0';
    } else {
        snprintf(out, len, "PID %lu", (unsigned long)pid);
    }
    CloseHandle(h);
}

static void print_json_str(const char *s) {
    putchar('"');
    for (; *s; s++) {
        if (*s == '"' || *s == '\\') { putchar('\\'); putchar(*s); }
        else if ((unsigned char)*s >= 0x20) putchar(*s);
    }
    putchar('"');
}

int main(int argc, char **argv) {
    const char *cmd = (argc >= 2) ? argv[1] : "list";
    DWORD targetPid = (argc >= 3) ? (DWORD)strtoul(argv[2], NULL, 10) : 0;
    float targetVal = (argc >= 4) ? (float)atof(argv[3]) : 0.0f;

    CoInitializeEx(NULL, COINIT_MULTITHREADED);

    IMMDeviceEnumerator *en = NULL;
    IMMDevice *dev = NULL;
    IAudioSessionManager2 *mgr = NULL;
    IAudioSessionEnumerator *senum = NULL;

    HRESULT hr = CoCreateInstance(&CLSID_MMDeviceEnumerator, NULL, CLSCTX_ALL, &IID_IMMDeviceEnumerator, (void**)&en);
    if (SUCCEEDED(hr) && en) hr = IMMDeviceEnumerator_GetDefaultAudioEndpoint(en, eRender, eConsole, &dev);
    if (SUCCEEDED(hr) && dev) hr = IMMDevice_Activate(dev, &IID_IAudioSessionManager2, CLSCTX_ALL, NULL, (void**)&mgr);
    if (SUCCEEDED(hr) && mgr) hr = IAudioSessionManager2_GetSessionEnumerator(mgr, &senum);

    if (strcmp(cmd, "list") == 0) {
        putchar('[');
        int printed = 0;
        if (SUCCEEDED(hr) && senum) {
            int count = 0;
            IAudioSessionEnumerator_GetCount(senum, &count);
            for (int i = 0; i < count; i++) {
                IAudioSessionControl *ctrl = NULL;
                if (FAILED(IAudioSessionEnumerator_GetSession(senum, i, &ctrl)) || !ctrl) continue;
                IAudioSessionControl2 *ctrl2 = NULL;
                if (SUCCEEDED(IAudioSessionControl_QueryInterface(ctrl, &IID_IAudioSessionControl2, (void**)&ctrl2)) && ctrl2) {
                    DWORD pid = 0;
                    IAudioSessionControl2_GetProcessId(ctrl2, &pid);
                    AudioSessionState state = AudioSessionStateInactive;
                    IAudioSessionControl_GetState(ctrl, &state);

                    ISimpleAudioVolume *vol = NULL;
                    if (SUCCEEDED(IAudioSessionControl_QueryInterface(ctrl, &IID_ISimpleAudioVolume, (void**)&vol)) && vol) {
                        float lvl = 1.0f;
                        BOOL muted = FALSE;
                        ISimpleAudioVolume_GetMasterVolume(vol, &lvl);
                        ISimpleAudioVolume_GetMute(vol, &muted);

                        char name[128];
                        get_proc_name(pid, name, sizeof(name));
                        if (state != AudioSessionStateExpired) {
                            if (printed > 0) putchar(',');
                            printf("{\"pid\":%lu,\"name\":", (unsigned long)pid);
                            print_json_str(name);
                            printf(",\"volume\":%d,\"muted\":%s,\"active\":%s}",
                                (int)(lvl * 100.0f + 0.5f),
                                muted ? "true" : "false",
                                (state == AudioSessionStateActive) ? "true" : "false");
                            printed++;
                        }
                        ISimpleAudioVolume_Release(vol);
                    }
                    IAudioSessionControl2_Release(ctrl2);
                }
                IAudioSessionControl_Release(ctrl);
            }
        }
        printf("]\n");
    } else if ((strcmp(cmd, "set") == 0 || strcmp(cmd, "mute") == 0) && SUCCEEDED(hr) && senum) {
        int count = 0;
        IAudioSessionEnumerator_GetCount(senum, &count);
        for (int i = 0; i < count; i++) {
            IAudioSessionControl *ctrl = NULL;
            if (FAILED(IAudioSessionEnumerator_GetSession(senum, i, &ctrl)) || !ctrl) continue;
            IAudioSessionControl2 *ctrl2 = NULL;
            if (SUCCEEDED(IAudioSessionControl_QueryInterface(ctrl, &IID_IAudioSessionControl2, (void**)&ctrl2)) && ctrl2) {
                DWORD pid = 0;
                IAudioSessionControl2_GetProcessId(ctrl2, &pid);
                if (pid == targetPid) {
                    ISimpleAudioVolume *vol = NULL;
                    if (SUCCEEDED(IAudioSessionControl_QueryInterface(ctrl, &IID_ISimpleAudioVolume, (void**)&vol)) && vol) {
                        if (strcmp(cmd, "set") == 0) {
                            float v = targetVal / 100.0f;
                            if (v < 0.0f) v = 0.0f;
                            if (v > 1.0f) v = 1.0f;
                            ISimpleAudioVolume_SetMasterVolume(vol, v, NULL);
                        } else {
                            ISimpleAudioVolume_SetMute(vol, targetVal > 0.5f ? TRUE : FALSE, NULL);
                        }
                        ISimpleAudioVolume_Release(vol);
                    }
                }
                IAudioSessionControl2_Release(ctrl2);
            }
            IAudioSessionControl_Release(ctrl);
        }
        printf("{\"ok\":true}\n");
    }

    if (senum) IAudioSessionEnumerator_Release(senum);
    if (mgr) IAudioSessionManager2_Release(mgr);
    if (dev) IMMDevice_Release(dev);
    if (en) IMMDeviceEnumerator_Release(en);
    CoUninitialize();
    return 0;
}
