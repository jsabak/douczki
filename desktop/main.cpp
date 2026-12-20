#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <wrl.h>
#include <WebView2.h>
#include <algorithm>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <string>
#include <string_view>
#include <vector>

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;

namespace {
constexpr wchar_t origin[] = L"https://douczki.invalid";
constexpr wchar_t home[] = L"https://douczki.invalid/index.html";
struct Asset {
    const wchar_t* path;
    const wchar_t* type;
    WORD id;
};
constexpr Asset assets[] = {
#include "catalog.h"
};

HWND window;
ComPtr<ICoreWebView2Environment> environment;
ComPtr<ICoreWebView2Controller> controller;
std::vector<BYTE> score;

void traceBoot(const char* stage) {
    DWORD written{};
    WriteFile(GetStdHandle(STD_ERROR_HANDLE), stage, static_cast<DWORD>(strlen(stage)), &written, nullptr);
}

void fail(const wchar_t* message, HRESULT status = E_FAIL) {
    // Surface initialization failures to a parent process even if no user can dismiss the dialog.
    char detail[128]{};
    const int count = sprintf_s(detail, "Douczki initialization failed (HRESULT 0x%08lX)\n",
                                static_cast<unsigned long>(status));
    DWORD written{};
    if (count > 0) WriteFile(GetStdHandle(STD_ERROR_HANDLE), detail, count, &written, nullptr);
    MessageBox(window, message, L"Douczki", MB_OK | MB_ICONERROR);
    PostMessage(window, WM_CLOSE, 0, 0);
}

void resize() {
    if (!controller) return;
    RECT bounds{};
    GetClientRect(window, &bounds);
    controller->put_Bounds(bounds);
}

// Only the optional document passed by the user is read from disk.
bool readScore(const fs::path& path) {
    const auto extension = path.extension();
    if (_wcsicmp(extension.c_str(), L".mscz") && _wcsicmp(extension.c_str(), L".mscx")) return false;
    std::ifstream input(path, std::ios::binary | std::ios::ate);
    const auto length = static_cast<std::streamoff>(input.tellg());
    if (!input || length <= 0 || length > 16 * 1024 * 1024) return false;
    score.resize(static_cast<size_t>(length));
    input.seekg(0);
    return static_cast<bool>(input.read(reinterpret_cast<char*>(score.data()), length));
}

HRESULT respond(ICoreWebView2WebResourceRequestedEventArgs* args, const BYTE* data, UINT size,
                const wchar_t* type) {
    ComPtr<IStream> stream;
    if (data) {
        stream.Attach(SHCreateMemStream(data, size));
        if (!stream) return E_OUTOFMEMORY;
    }
    const auto headers = std::wstring(L"Content-Type: ") + type +
        L"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n"
        L"Content-Security-Policy: default-src 'self'; base-uri 'none'; object-src 'none'; "
        L"frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:";
    ComPtr<ICoreWebView2WebResourceResponse> response;
    const HRESULT result = environment->CreateWebResourceResponse(
        stream.Get(), data ? 200 : 404, data ? L"OK" : L"Not Found", headers.c_str(), &response);
    return FAILED(result) ? result : args->put_Response(response.Get());
}

// Resolve a closed list of virtual paths. No HTTP listener or filesystem mapping.
HRESULT request(ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs* args) {
    ComPtr<ICoreWebView2WebResourceRequest> req;
    LPWSTR raw = nullptr;
    if (FAILED(args->get_Request(&req)) || FAILED(req->get_Uri(&raw)) || !raw)
        return respond(args, nullptr, 0, L"text/plain");
    const std::wstring url(raw);
    CoTaskMemFree(raw);
    const std::wstring_view path = url.compare(0, std::size(origin)-1, origin) == 0
        ? std::wstring_view(url).substr(std::size(origin)-1) : std::wstring_view{};
    if (path == L"/local.mscz" && !score.empty())
        return respond(args, score.data(), static_cast<UINT>(score.size()), L"application/octet-stream");
    for (const auto& asset : assets) {
        if (path != asset.path) continue;
        const auto res = FindResource(nullptr, MAKEINTRESOURCE(asset.id), RT_RCDATA);
        if (!res) break;
        const auto data = static_cast<const BYTE*>(LockResource(LoadResource(nullptr, res)));
        const auto size = SizeofResource(nullptr, res);
        if (!data || !size) break;
        if (path == L"/index.html" && !score.empty()) {
            std::string html(reinterpret_cast<const char*>(data), size);
            const auto head = html.find("<head>");
            if (head != std::string::npos) html.insert(head + 6, "<meta name=\"local-score\" content=\"1\">");
            return respond(args, reinterpret_cast<const BYTE*>(html.data()), static_cast<UINT>(html.size()), asset.type);
        }
        return respond(args, data, size, asset.type);
    }
    return respond(args, nullptr, 0, L"text/plain");
}

HRESULT configure(ICoreWebView2* view) {
    ComPtr<ICoreWebView2Settings> settings;
    if (SUCCEEDED(view->get_Settings(&settings))) {
        settings->put_AreHostObjectsAllowed(FALSE);
        settings->put_IsWebMessageEnabled(FALSE);
        settings->put_IsStatusBarEnabled(FALSE);
    }
    EventRegistrationToken token{};
    if (FAILED(view->AddWebResourceRequestedFilter(L"*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)) ||
        FAILED(view->add_WebResourceRequested(
            Callback<ICoreWebView2WebResourceRequestedEventHandler>(request).Get(), &token))) return E_FAIL;
    view->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* args) -> HRESULT {
            LPWSTR url = nullptr;
            const bool allowed = SUCCEEDED(args->get_Uri(&url)) && url && !wcscmp(url, home);
            CoTaskMemFree(url);
            return args->put_Cancel(!allowed);
        }).Get(), &token);
    view->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs* args) -> HRESULT {
            return args->put_Handled(TRUE);
        }).Get(), &token);
    view->add_PermissionRequested(Callback<ICoreWebView2PermissionRequestedEventHandler>(
        [](ICoreWebView2*, ICoreWebView2PermissionRequestedEventArgs* args) -> HRESULT {
            COREWEBVIEW2_PERMISSION_KIND kind{};
            args->get_PermissionKind(&kind);
            if (kind != COREWEBVIEW2_PERMISSION_KIND_MICROPHONE)
                return args->put_State(COREWEBVIEW2_PERMISSION_STATE_DENY);
            return S_OK; // WebView2 displays its own microphone consent prompt.
        }).Get(), &token);
    view->add_DocumentTitleChanged(Callback<ICoreWebView2DocumentTitleChangedEventHandler>(
        [](ICoreWebView2* web, IUnknown*) -> HRESULT {
            LPWSTR title = nullptr;
            if (SUCCEEDED(web->get_DocumentTitle(&title)) && title) SetWindowText(window, title);
            CoTaskMemFree(title);
            return S_OK;
        }).Get(), &token);
    return view->Navigate(home);
}

HRESULT ready(HRESULT status, ICoreWebView2Controller* created) {
    if (!IsWindow(window)) return S_OK;
    controller = created;
    ComPtr<ICoreWebView2> view;
    if (FAILED(status) || !controller || FAILED(controller->get_CoreWebView2(&view)) ||
        FAILED(configure(view.Get()))) {
        fail(L"Nie można otworzyć aplikacji. Sprawdź instalację Microsoft Edge WebView2.", status);
        return S_OK;
    }
    resize();
    controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    return S_OK;
}

void initialize() {
    PWSTR local = nullptr;
    if (FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData, 0, nullptr, &local))) {
        fail(L"Nie można otworzyć folderu danych aplikacji.");
        return;
    }
    const auto profile = fs::path(local) / L"Douczki" / L"WebView2";
    CoTaskMemFree(local);
    auto callback = Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
        [](HRESULT status, ICoreWebView2Environment* created) -> HRESULT {
            if (!IsWindow(window)) return S_OK;
            traceBoot("boot: got environment\n");
            environment = created;
            if (FAILED(status) || !environment || FAILED(environment->CreateCoreWebView2Controller(
                    window, Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(ready).Get())))
                fail(L"Nie można uruchomić WebView2. Sprawdź instalację oraz dostęp do folderu danych.", status);
            return S_OK;
        });
    traceBoot("boot: creating environment\n");
    const HRESULT result = CreateCoreWebView2EnvironmentWithOptions(nullptr, profile.c_str(), nullptr, callback.Get());
    if (FAILED(result))
        fail(L"Do uruchomienia Douczek potrzebny jest Microsoft Edge WebView2 Runtime. "
             L"Zainstaluj go ze strony Microsoft i uruchom program ponownie.", result);
}

LRESULT CALLBACK messages(HWND hwnd, UINT message, WPARAM w, LPARAM l) {
    switch (message) {
    case WM_SIZE:
        if (controller) controller->put_IsVisible(w != SIZE_MINIMIZED);
        resize();
        return 0;
    case WM_MOVE:
        if (controller) controller->NotifyParentWindowPositionChanged();
        return 0;
    case WM_SETFOCUS:
        if (controller) controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        return 0;
    case WM_DPICHANGED: {
        const auto bounds = reinterpret_cast<RECT*>(l);
        SetWindowPos(hwnd, nullptr, bounds->left, bounds->top, bounds->right - bounds->left,
                     bounds->bottom - bounds->top, SWP_NOZORDER | SWP_NOACTIVATE);
        return 0;
    }
    case WM_DESTROY:
        if (controller) controller->Close();
        controller.Reset();
        environment.Reset();
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProc(hwnd, message, w, l);
}
} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int show) {
    traceBoot("boot: WinMain\n");
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if (FAILED(OleInitialize(nullptr))) return 1;
    WNDCLASS wc{};
    wc.hInstance = instance;
    wc.lpfnWndProc = messages;
    wc.lpszClassName = L"Douczki";
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.hIcon = LoadIcon(instance, MAKEINTRESOURCE(1));
    wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
    RegisterClass(&wc);
    RECT work{};
    SystemParametersInfo(SPI_GETWORKAREA, 0, &work, 0);
    const int width = std::min<int>(work.right - work.left, MulDiv(1380, GetDpiForSystem(), 96));
    const int height = std::min<int>(work.bottom - work.top, MulDiv(900, GetDpiForSystem(), 96));
    window = CreateWindow(wc.lpszClassName, L"Douczki", WS_OVERLAPPEDWINDOW,
        (work.left+work.right-width)/2, (work.top+work.bottom-height)/2,
        width, height, nullptr, nullptr, instance, nullptr);
    if (!window) return 1;
    int count = 0;
    LPWSTR* args = CommandLineToArgvW(GetCommandLine(), &count);
    if (args && count > 1 && !readScore(args[1])) {
        score.clear();
        MessageBox(window, L"Nie udało się odczytać pliku. Wybierz plik .mscz lub .mscx do 16 MB.",
                   L"Douczki", MB_OK | MB_ICONWARNING);
    }
    LocalFree(args);
    traceBoot("boot: window created\n");
    ShowWindow(window, show);
    initialize();
    traceBoot("boot: message loop\n");
    MSG message{};
    while (GetMessage(&message, nullptr, 0, 0) > 0) {
        TranslateMessage(&message);
        DispatchMessage(&message);
    }
    OleUninitialize();
    return 0;
}
