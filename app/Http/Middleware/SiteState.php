<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class SiteState
{
    public function handle(Request $request, Closure $next)
    {
        if (defined('EXXA_ENTRY_LOCKED')) {
            return $next($request);
        }
        $lock = null;
        if ($shared = getenv('EXXA_SHARED_PATH')) {
            $maintenance = is_file($shared.'/maintenance');
            $probe = defined('EXXA_DEPLOY_PROBE') && EXXA_DEPLOY_PROBE && $request->isMethod('GET');
            if ($maintenance && ! $probe) {
                return response('سایت تا چند لحظهٔ دیگر در دسترس خواهد بود. / We will be back shortly.', 503)->header('Retry-After', '30');
            }
            if (! $probe) {
                $lock = fopen($shared.'/site.lock', 'c+');
                if (! $lock || ! flock($lock, LOCK_SH)) {
                    abort(503);
                }
                if (is_file($shared.'/maintenance')) {
                    flock($lock, LOCK_UN);
                    fclose($lock);

                    return response('We will be back shortly.', 503)->header('Retry-After', '30');
                }
            }
        }
        try {
            return $next($request);
        } finally {
            if (is_resource($lock)) {
                flock($lock, LOCK_UN);
                fclose($lock);
            }
        }
    }
}
