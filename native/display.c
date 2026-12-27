/*
 * Gear Studio — Native Win32 Display Mode Helper
 * Safely queries current display mode, lists supported modes, switches resolution/Hz,
 * and restores desktop resolution cleanly.
 *
 * Usage:
 *   display.exe --current
 *   display.exe --list
 *   display.exe --set <width> <height> <hz>
 */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    DWORD w;
    DWORD h;
    DWORD hz;
} ModeEntry;

static int cmp_mode(const void* a, const void* b) {
    const ModeEntry* ma = (const ModeEntry*)a;
    const ModeEntry* mb = (const ModeEntry*)b;
    if (ma->w != mb->w) return (mb->w > ma->w) ? 1 : -1;
    if (ma->h != mb->h) return (mb->h > ma->h) ? 1 : -1;
    if (ma->hz != mb->hz) return (mb->hz > ma->hz) ? 1 : -1;
    return 0;
}

int main(int argc, char** argv) {
    if (argc < 2 || strcmp(argv[1], "--current") == 0) {
        DEVMODEA dm;
        ZeroMemory(&dm, sizeof(dm));
        dm.dmSize = sizeof(dm);
        if (!EnumDisplaySettingsA(NULL, ENUM_CURRENT_SETTINGS, &dm)) {
            printf("{\"ok\":false}\n");
            return 1;
        }
        printf("{\"ok\":true,\"width\":%lu,\"height\":%lu,\"hz\":%lu}\n",
               (unsigned long)dm.dmPelsWidth,
               (unsigned long)dm.dmPelsHeight,
               (unsigned long)dm.dmDisplayFrequency);
        return 0;
    }

    if (strcmp(argv[1], "--list") == 0) {
        DEVMODEA dm;
        ZeroMemory(&dm, sizeof(dm));
        dm.dmSize = sizeof(dm);
        ModeEntry modes[512];
        int count = 0;

        for (DWORD i = 0; EnumDisplaySettingsA(NULL, i, &dm); i++) {
            if (dm.dmBitsPerPel < 32) continue;
            int dup = 0;
            for (int j = 0; j < count; j++) {
                if (modes[j].w == dm.dmPelsWidth && modes[j].h == dm.dmPelsHeight && modes[j].hz == dm.dmDisplayFrequency) {
                    dup = 1;
                    break;
                }
            }
            if (!dup && count < 512) {
                modes[count].w = dm.dmPelsWidth;
                modes[count].h = dm.dmPelsHeight;
                modes[count].hz = dm.dmDisplayFrequency;
                count++;
            }
        }
        qsort(modes, count, sizeof(ModeEntry), cmp_mode);
        printf("[");
        for (int j = 0; j < count; j++) {
            printf("%s{\"width\":%lu,\"height\":%lu,\"hz\":%lu}",
                   j > 0 ? "," : "",
                   (unsigned long)modes[j].w,
                   (unsigned long)modes[j].h,
                   (unsigned long)modes[j].hz);
        }
        printf("]\n");
        return 0;
    }

    if (strcmp(argv[1], "--set") == 0 && argc >= 4) {
        DWORD w = (DWORD)strtoul(argv[2], NULL, 10);
        DWORD h = (DWORD)strtoul(argv[3], NULL, 10);
        DWORD hz = (argc >= 5) ? (DWORD)strtoul(argv[4], NULL, 10) : 0;

        DEVMODEA dm;
        ZeroMemory(&dm, sizeof(dm));
        dm.dmSize = sizeof(dm);
        if (!EnumDisplaySettingsA(NULL, ENUM_CURRENT_SETTINGS, &dm)) {
            printf("{\"ok\":false,\"error\":\"enum_failed\"}\n");
            return 1;
        }

        if (dm.dmPelsWidth == w && dm.dmPelsHeight == h && (hz == 0 || dm.dmDisplayFrequency == hz)) {
            printf("{\"ok\":true,\"unchanged\":true,\"width\":%lu,\"height\":%lu,\"hz\":%lu}\n",
                   (unsigned long)dm.dmPelsWidth, (unsigned long)dm.dmPelsHeight, (unsigned long)dm.dmDisplayFrequency);
            return 0;
        }

        /* Find exact matching supported mode first (prefer requested Hz or highest Hz for WxH) */
        DEVMODEA best;
        ZeroMemory(&best, sizeof(best));
        int found = 0;
        DWORD bestHz = 0;
        DEVMODEA cand;
        ZeroMemory(&cand, sizeof(cand));
        cand.dmSize = sizeof(cand);

        for (DWORD i = 0; EnumDisplaySettingsA(NULL, i, &cand); i++) {
            if (cand.dmBitsPerPel < 32) continue;
            if (cand.dmPelsWidth == w && cand.dmPelsHeight == h) {
                if (hz > 0 && cand.dmDisplayFrequency == hz) {
                    best = cand;
                    found = 1;
                    break;
                }
                if (!found || cand.dmDisplayFrequency > bestHz) {
                    best = cand;
                    bestHz = cand.dmDisplayFrequency;
                    found = 1;
                }
            }
        }

        if (!found) {
            printf("{\"ok\":false,\"error\":\"mode_not_supported\",\"width\":%lu,\"height\":%lu,\"hz\":%lu}\n",
                   (unsigned long)w, (unsigned long)h, (unsigned long)hz);
            return 2;
        }

        best.dmFields = DM_PELSWIDTH | DM_PELSHEIGHT | DM_DISPLAYFREQUENCY | DM_BITSPERPEL;
        LONG res = ChangeDisplaySettingsExA(NULL, &best, NULL, CDS_FULLSCREEN, NULL);
        if (res != DISP_CHANGE_SUCCESSFUL) {
            res = ChangeDisplaySettingsExA(NULL, &best, NULL, 0, NULL);
        }

        if (res == DISP_CHANGE_SUCCESSFUL) {
            printf("{\"ok\":true,\"width\":%lu,\"height\":%lu,\"hz\":%lu}\n",
                   (unsigned long)best.dmPelsWidth, (unsigned long)best.dmPelsHeight, (unsigned long)best.dmDisplayFrequency);
            return 0;
        } else {
            printf("{\"ok\":false,\"error\":\"change_failed\",\"code\":%ld}\n", (long)res);
            return 3;
        }
    }

    printf("{\"ok\":false,\"error\":\"invalid_args\"}\n");
    return 1;
}
