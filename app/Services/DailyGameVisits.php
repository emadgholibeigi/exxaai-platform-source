<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class DailyGameVisits
{
    public function record(Request $request): void
    {
        $date = now('Asia/Tehran')->toDateString();
        $token = null;
        $isProbe = defined('EXXA_DEPLOY_PROBE') && EXXA_DEPLOY_PROBE;
        if (! $isProbe && ! preg_match('/bot|crawler|spider|slurp|preview|headless/i', $request->userAgent() ?? '')) {
            $token = (string) $request->cookie('exxa_visitor', '');
            if (! preg_match('/^[a-f0-9]{32}$/', $token)) {
                $token = bin2hex(random_bytes(16));
            }
            $request->cookies->set('exxa_visitor', $token);

            DB::table('game_page_daily_visitors')->insertOrIgnore([
                'visit_date' => $date,
                'visitor_hash' => hash_hmac('sha256', $date."\n".$token, config('app.key')),
            ]);
            DB::table('game_page_daily_visitors')->where('visit_date', '<', $date)->delete();
        }
    }
}
