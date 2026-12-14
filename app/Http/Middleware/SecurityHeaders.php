<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next)
    {
        $nonce = base64_encode(random_bytes(18));
        $request->attributes->set('csp_nonce', $nonce);
        if (app()->isProduction()) {
            $canonical = parse_url(config('app.url'), PHP_URL_HOST);
            $base = preg_replace('/^www\./', '', (string) $canonical);
            $allowed = [$base, 'www.'.$base];
            abort_unless(in_array($request->getHost(), $allowed, true), 400);
            if (! $request->isSecure() || $request->getHost() !== $canonical) {
                return redirect(rtrim(config('app.url'), '/').$request->getRequestUri(), 301);
            }
        }
        if ($request->isMethod('GET') && preg_match('~^/(fa|en)(/projects/[a-z0-9-]+)?$~D', $request->getPathInfo())) {
            return new RedirectResponse($request->getSchemeAndHttpHost().$request->getPathInfo().'/'.($request->getQueryString() ? '?'.$request->getQueryString() : ''), 301);
        }
        $response = $next($request);
        if (app()->isProduction() && $request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=15552000');
        }
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $response->headers->set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'nonce-{$nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        if ($request->is('admin', 'admin/*')) {
            $response->headers->set('Cache-Control', 'no-store, private');
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        }

        return $response;
    }
}
