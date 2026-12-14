<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ShowcaseController;
use App\Models\Project;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect('/fa/', 301));
Route::get('/healthz/', fn () => response()->json(['status' => 'ok', 'release' => config('app.release')]));
Route::get('/google16981d75615e4dd5.html', fn () => response('google-site-verification: google16981d75615e4dd5.html')->header('Content-Type', 'text/html'));
Route::get('/robots.txt', fn () => response("User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /__exxa_deploy.php\nSitemap: ".rtrim(config('app.url'), '/')."/sitemap.xml\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']));
Route::get('/sitemap.xml', function () {
    $base = rtrim(config('app.url'), '/');
    $urls = [];
    foreach (['fa', 'en'] as $lang) {
        $urls[] = ['url' => $base.'/'.$lang.'/', 'lastmod' => null, 'slug' => null];
    }
    $urls[] = ['url' => $base.'/exxagames', 'lastmod' => null, 'slug' => null];
    $urls[] = ['url' => $base.'/en/exxagames/', 'lastmod' => null, 'slug' => null];
    foreach (Project::where('is_published', true)->orderBy('order')->get(['slug', 'updated_at']) as $project) {
        foreach (['fa', 'en'] as $lang) {
            $urls[] = ['url' => $base.'/'.$lang.'/projects/'.$project->slug.'/', 'lastmod' => $project->updated_at->toAtomString(), 'slug' => $project->slug];
        }
    }

    return response()->view('sitemap', ['urls' => $urls, 'base' => $base], 200)->header('Content-Type', 'application/xml; charset=UTF-8');
});
Route::get('/exxagames', [ShowcaseController::class, 'games'])->defaults('lang', 'fa')->name('showcase.games');
Route::middleware('guest')->group(function () {
    Route::get('/admin/login/', [AuthController::class, 'loginForm'])->name('login');
    Route::post('/admin/login/', [AuthController::class, 'login'])->middleware('throttle:30,1');
});
Route::prefix('admin')->middleware(['auth', 'administrator'])->group(function () {
    Route::get('/', [AdminController::class, 'dashboard']);
    Route::post('/logout/', [AuthController::class, 'logout']);
    Route::get('/projects/', [AdminController::class, 'projects']);
    Route::get('/projects/create/', [AdminController::class, 'projectForm']);
    Route::post('/projects/create/', [AdminController::class, 'saveProject']);
    Route::get('/projects/{project}/edit/', [AdminController::class, 'projectForm']);
    Route::post('/projects/{project}/edit/', [AdminController::class, 'saveProject']);
    Route::post('/projects/{project}/toggle/', [AdminController::class, 'toggleProject']);
    Route::post('/projects/{project}/delete/', [AdminController::class, 'deleteProject']);
    Route::get('/projects/{project}/media/create/', [AdminController::class, 'mediaForm']);
    Route::post('/projects/{project}/media/create/', [AdminController::class, 'saveMedia']);
    Route::get('/projects/{project}/media/{item}/edit/', [AdminController::class, 'mediaForm']);
    Route::post('/projects/{project}/media/{item}/edit/', [AdminController::class, 'saveMedia']);
    Route::post('/projects/{project}/media/{item}/delete/', [AdminController::class, 'deleteMedia']);
    Route::get('/founder/', [AdminController::class, 'founderForm']);
    Route::post('/founder/', [AdminController::class, 'saveFounder']);
    Route::get('/site/', [AdminController::class, 'siteForm']);
    Route::post('/site/', [AdminController::class, 'saveSite']);
    Route::get('/inquiries/', [AdminController::class, 'inquiries']);
    Route::get('/inquiries/{inquiry}/', [AdminController::class, 'inquiry']);
    Route::post('/inquiries/{inquiry}/read/', [AdminController::class, 'readInquiry']);
    Route::post('/inquiries/{inquiry}/delete/', [AdminController::class, 'deleteInquiry']);
    Route::get('/analytics/', [AdminController::class, 'analytics']);
    Route::get('/users/', [AdminController::class, 'users']);
    Route::post('/users/create/', [AdminController::class, 'saveUser']);
    Route::post('/users/{user}/', [AdminController::class, 'saveUser']);
    Route::get('/security/', [AdminController::class, 'security']);
    Route::post('/security/', [AdminController::class, 'savePassword']);
    Route::get('/audit/', [AdminController::class, 'auditLog']);
});
Route::get('/{lang}/', [ShowcaseController::class, 'home'])->whereIn('lang', ['fa', 'en'])->name('showcase.home');
Route::get('/{lang}/exxagames/', [ShowcaseController::class, 'games'])->whereIn('lang', ['fa', 'en'])->name('showcase.games.localized');
Route::post('/{lang}/', [ShowcaseController::class, 'contact'])->whereIn('lang', ['fa', 'en'])->name('showcase.contact');
Route::get('/{lang}/projects/{slug}/', [ShowcaseController::class, 'project'])->whereIn('lang', ['fa', 'en'])->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*')->name('showcase.project');
