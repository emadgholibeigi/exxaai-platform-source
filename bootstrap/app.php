<?php

use App\Http\Middleware\Administrator;
use App\Http\Middleware\Analytics;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SiteState;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', commands: __DIR__.'/../routes/console.php')
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(SiteState::class);
        $middleware->web(prepend: [SecurityHeaders::class], append: [Analytics::class]);
        $middleware->alias(['administrator' => Administrator::class]);
        $middleware->redirectGuestsTo('/admin/login');
        $middleware->redirectUsersTo('/admin');
    })->withExceptions(function (Exceptions $exceptions): void {})->create();
