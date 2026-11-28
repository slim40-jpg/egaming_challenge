#pragma once
// Windows-only example. Link with WinHTTP: #pragma comment(lib, "winhttp.lib")
#include <windows.h>
#include <winhttp.h>
#include <string>
#include <sstream>
#include <iostream>

#pragma comment(lib, "winhttp.lib")

inline std::wstring widen(const std::string& s) {
    if (s.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0);
    std::wstring out(n > 0 ? n : 0, L'\0');
    if (n > 0) {
        MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, &out[0], n);
        out.resize(n - 1); // remove the terminating null character
    }
    return out;
}

// For local lab only, HTTP to localhost. For remote deployments use HTTPS and certificate validation.
inline bool SendSecOpsEvent(
    const std::wstring& host,
    INTERNET_PORT port,
    const std::wstring& token,
    const std::string& source,
    const std::string& eventType,
    const std::string& severity,
    const std::string& message,
    const std::string& safeAttributesJson = "{}"
) {
    HINTERNET session = WinHttpOpen(L"eGaming-SecOps-Agent/1.0",
        WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME,
        WINHTTP_NO_PROXY_BYPASS, 0);
    if (!session) return false;

    HINTERNET connect = WinHttpConnect(session, host.c_str(), port, 0);
    if (!connect) { WinHttpCloseHandle(session); return false; }

    HINTERNET request = WinHttpOpenRequest(connect, L"POST", L"/v1/events",
        nullptr, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, 0);
    if (!request) {
        WinHttpCloseHandle(connect); WinHttpCloseHandle(session); return false;
    }

    std::ostringstream body;
    body << "{\"source\":\"" << source
         << "\",\"event_type\":\"" << eventType
         << "\",\"severity\":\"" << severity
         << "\",\"message\":\"" << message
         << "\",\"attributes\":" << safeAttributesJson << "}";
    std::string payload = body.str();

    std::wstring headers = L"Content-Type: application/json\r\nAuthorization: Bearer " + token;
    BOOL ok = WinHttpSendRequest(request, headers.c_str(), (DWORD)-1L,
        (LPVOID)payload.data(), (DWORD)payload.size(), (DWORD)payload.size(), 0);
    if (ok) ok = WinHttpReceiveResponse(request, nullptr);

    DWORD status = 0, statusSize = sizeof(status);
    if (ok) {
        WinHttpQueryHeaders(request, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            WINHTTP_HEADER_NAME_BY_INDEX, &status, &statusSize, WINHTTP_NO_HEADER_INDEX);
    }

    WinHttpCloseHandle(request);
    WinHttpCloseHandle(connect);
    WinHttpCloseHandle(session);
    return ok && status == 202;
}
