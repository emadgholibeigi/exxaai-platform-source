<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class Analytics
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        if ((defined('EXXA_DEPLOY_PROBE') && EXXA_DEPLOY_PROBE) || ! $request->isMethod('GET') || $response->getStatusCode() !== 200 || ! $request->routeIs('showcase.*') || preg_match('/bot|crawler|spider|slurp|preview|headless/i', $request->userAgent() ?? '')) {
            return $response;
        }
        $token = (string) $request->cookie('exxa_visitor', '');
        if (! preg_match('/^[a-f0-9]{32}$/', $token)) {
            $token = bin2hex(random_bytes(16));
        }
        $hash = hash_hmac('sha256', $token, config('app.key'));
        $source = $this->source($request);
        $date = now()->toDateString();
        $timestamp = now()->toDateTimeString();
        try {
            DB::transaction(function () use ($request, $hash, $source, $date, $timestamp) {
                $this->increment('site_visit_dailies', ['date' => $date], ['date']);
                DB::table('active_visitors')->upsert([['visitor_hash' => $hash, 'first_seen' => $timestamp, 'last_seen' => $timestamp]], ['visitor_hash'], ['last_seen']);
                $this->increment('visit_source_dailies', array_merge(['date' => $date, 'source_key' => hash('sha256', json_encode($source))], $source), ['date', 'source_key']);
                $path = '/'.$request->path();
                $this->increment('page_visit_dailies', ['date' => $date, 'page_key' => hash('sha256', $path), 'path' => $path, 'language' => $request->route('lang')], ['date', 'page_key']);
            }, 2);
            // An indexed, infrequent cleanup keeps short-lived visitor data bounded.
            if (random_int(1, 100) === 1) {
                DB::table('active_visitors')->where('last_seen', '<', now()->subDays(30))->delete();
            }
        } catch (\Throwable $error) {
            report($error);

            return $response;
        }
        $secure = $request->isSecure();
        $response->headers->setCookie(cookie('exxa_visitor', $token, 525600, '/', null, $secure, true, false, 'lax'));
        $response->headers->setCookie(cookie('exxa_source', json_encode($source), 30, '/', null, $secure, true, false, 'lax'));

        return $response;
    }

    private function increment(string $table, array $attributes, array $unique): void
    {
        DB::table($table)->upsert([$attributes + ['views' => 1]], $unique, ['views' => DB::raw('views + 1')]);
    }

    private function source(Request $request): array
    {
        $source = ['category' => 'direct', 'domain' => '', 'utm_source' => '', 'utm_medium' => '', 'utm_campaign' => ''];
        $referrer = $request->headers->get('referer', '');
        $host = mb_strtolower(rtrim((string) (parse_url($referrer, PHP_URL_HOST) ?? ''), '.'));
        $host = preg_replace('/^www\./', '', $host);
        $self = preg_replace('/^www\./', '', mb_strtolower($request->getHost()));
        $campaign = is_string($request->query('utm_source')) ? $request->query('utm_source') : '';
        if (($host === '' || $host === $self) && $campaign === '') {
            $prior = json_decode((string) $request->cookie('exxa_source', ''), true);
            if (is_array($prior) && array_keys($prior) === array_keys($source) && in_array($prior['category'], ['direct', 'search', 'social', 'referral', 'campaign'], true)) {
                return $prior;
            }
        }
        if ($host !== '' && $host !== $self && strlen($host) <= 253 && preg_match('/^[a-z0-9.-]+$/', $host)) {
            $source['domain'] = $host;
            $source['category'] = 'referral';
            if (preg_match('/(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.[a-z.]+|duckduckgo\.com|yandex\.[a-z.]+|baidu\.com|ecosia\.org|search\.brave\.com)$/', $host)) {
                $source['category'] = 'search';
            }
            if (preg_match('/(^|\.)(instagram\.com|facebook\.com|t\.co|x\.com|twitter\.com|linkedin\.com|t\.me|telegram\.me|youtube\.com|youtu\.be|tiktok\.com|pinterest\.[a-z.]+|reddit\.com|whatsapp\.com|ble\.ir)$/', $host)) {
                $source['category'] = 'social';
            }
        }
        foreach (['utm_source' => 64, 'utm_medium' => 32, 'utm_campaign' => 96] as $key => $limit) {
            $source[$key] = mb_substr(preg_replace('/[^\p{L}\p{N} _.-]/u', '', mb_convert_encoding((is_string($request->query($key)) ? $request->query($key) : ''), 'UTF-8', 'UTF-8')), 0, $limit);
        }
        if ($source['utm_source'] !== '' && $source['category'] === 'direct') {
            $source['category'] = 'campaign';
        }

        return $source;
    }
}
