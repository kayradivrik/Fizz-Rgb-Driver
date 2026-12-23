/*
 * Gear Studio — 0.5ms Precision Windows Timer Resolution Helper (ISLC-style)
 * Uses documented ntdll NtQueryTimerResolution / NtSetTimerResolution dynamically.
 * Zero CPU usage while locked (blocks waiting on stdin EOF or "QUIT").
 *
 * Usage:
 *   timer05.exe --query        -> prints current timer resolution JSON & exits
 *   timer05.exe --lock [5000]  -> locks resolution (default 5000 = 0.50ms) until QUIT/EOF
 */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef LONG (NTAPI *NtQueryTimerResolution_t)(ULONG* MaximumResolution, ULONG* MinimumResolution, ULONG* CurrentResolution);
typedef LONG (NTAPI *NtSetTimerResolution_t)(ULONG DesiredResolution, BOOLEAN SetResolution, ULONG* CurrentResolution);

int main(int argc, char** argv) {
    HMODULE ntdll = GetModuleHandleA("ntdll.dll");
    if (!ntdll) {
        printf("{\"ok\":false,\"error\":\"ntdll_missing\"}\n");
        fflush(stdout);
        return 1;
    }

    NtQueryTimerResolution_t pQuery = (NtQueryTimerResolution_t)GetProcAddress(ntdll, "NtQueryTimerResolution");
    NtSetTimerResolution_t pSet = (NtSetTimerResolution_t)GetProcAddress(ntdll, "NtSetTimerResolution");
    if (!pQuery || !pSet) {
        printf("{\"ok\":false,\"error\":\"proc_missing\"}\n");
        fflush(stdout);
        return 1;
    }

    ULONG maxRes = 156250, minRes = 5000, curRes = 156250;
    pQuery(&maxRes, &minRes, &curRes);

    int doLock = 0;
    ULONG desired = minRes; /* typically 5000 = 0.500ms */

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--lock") == 0) {
            doLock = 1;
            if (i + 1 < argc) {
                ULONG v = (ULONG)strtoul(argv[i + 1], NULL, 10);
                if (v >= 5000 && v <= 156250) desired = v;
            }
        }
    }

    if (!doLock) {
        printf("{\"ok\":true,\"locked\":false,\"maxMs\":%.3f,\"minMs\":%.3f,\"currentMs\":%.3f}\n",
               maxRes / 10000.0, minRes / 10000.0, curRes / 10000.0);
        fflush(stdout);
        return 0;
    }

    if (desired < minRes) desired = minRes;
    ULONG actual = curRes;
    LONG st = pSet(desired, TRUE, &actual);

    printf("{\"ok\":%s,\"locked\":%s,\"maxMs\":%.3f,\"minMs\":%.3f,\"currentMs\":%.3f}\n",
           (st == 0) ? "true" : "false",
           (st == 0) ? "true" : "false",
           maxRes / 10000.0, minRes / 10000.0, actual / 10000.0);
    fflush(stdout);

    if (st != 0) return 1;

    /* Block with 0% CPU until parent sends QUIT or closes stdin pipe */
    char line[64];
    while (fgets(line, sizeof(line), stdin) != NULL) {
        if (strncmp(line, "QUIT", 4) == 0) break;
    }

    ULONG restored = 0;
    pSet(desired, FALSE, &restored);
    return 0;
}
