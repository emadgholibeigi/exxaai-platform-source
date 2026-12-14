<?php

namespace Tests;

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

class SecurityHeadersTest extends TestCase
{
    public function test_production_https_canonical_host_and_language_paths(): void
    {
        $this->app['env'] = 'production';
        config(['app.url' => 'https://www.example.com']);
        $middleware = new SecurityHeaders;
        $response = $middleware->handle(Request::create('https://example.com/fa/'), fn () => response('ok'));
        $this->assertSame(301, $response->getStatusCode());
        $this->assertSame('https://www.example.com/fa/', $response->headers->get('Location'));
        $response = $middleware->handle(Request::create('http://www.example.com/en/'), fn () => response('ok'));
        $this->assertSame(301, $response->getStatusCode());
        $response = $middleware->handle(Request::create('https://www.example.com/en/'), fn () => response('ok'));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString("script-src 'self' 'nonce-", $response->headers->get('Content-Security-Policy'));
        $this->assertSame('max-age=15552000', $response->headers->get('Strict-Transport-Security'));
        $response = $middleware->handle(Request::create('https://www.example.com/en?utm_source=test'), fn () => response('ok'));
        $this->assertSame('https://www.example.com/en/?utm_source=test', $response->headers->get('Location'));
        $this->expectException(HttpException::class);
        $middleware->handle(Request::create('https://attacker.example/fa/'), fn () => response('ok'));
    }
}
