<?php

namespace Tests;

use App\Models\ContactInquiry;
use App\Models\Founder;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class SiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function admin(string $role = 'owner'): User
    {
        $user = User::create(['name' => 'Test', 'email' => $role.'@example.com', 'password' => 'a-strong-password', 'role' => $role, 'is_active' => true]);
        $this->actingAs($user)->withSession(['auth_password_hash' => $user->password]);

        return $user;
    }

    public function test_bilingual_showcase_pages_render_and_expose_localized_seo(): void
    {
        $this->get('/')->assertRedirect('/fa/')->assertStatus(301);
        $this->get('/exxagames')->assertOk()->assertSee('lang="fa"', false)->assertSee('EXXA GAMES', false)->assertSee('رنگو')->assertSee('hreflang="en"', false)->assertDontSee('بازدیدکنندهٔ یکتای امروز')->assertSee('images/games/rango-color-workshop.png', false)->assertSee('alt="کارگاه رنگ رنگو با قوطی رنگ آبی و پنج مخزن رنگ‌دانه"', false)->assertSee('exxaai-platform-source')->assertSee('https://github.com/emadgholibeigi/exxaai-platform-source', false)->assertSee('دریافت از کافه‌بازار')->assertSee('https://cafebazaar.ir/app/ir.exxastudio.color_game', false)->assertSee('rel="noopener noreferrer"', false);
        $this->get('/en/exxagames/')->assertOk()->assertSee('lang="en"', false)->assertSee('Games by EXXA')->assertSee('Rango')->assertSee('images/games/rango-color-workshop.png', false)->assertSee('alt="Rango color workshop with a blue paint can and five pigment dispensers"', false)->assertSee('exxaai-platform-source')->assertSee('https://github.com/emadgholibeigi/exxaai-platform-source', false)->assertSee('rel="canonical"', false)->assertDontSee('Unique visitors today')->assertSee('Get it on Cafe Bazaar');
        foreach (['fa', 'en'] as $lang) {
            $this->get('/'.$lang.'/')->assertOk()->assertSee('lang="'.$lang.'"', false)->assertSee('application/ld+json', false)->assertSee('hreflang="x-default"', false)->assertSee('data-exxa-journey', false);
            foreach (Project::all() as $project) {
                $this->get('/'.$lang.'/projects/'.$project->slug.'/')->assertOk()->assertSee(e($project->{'title_'.$lang}), false)->assertSee('rel="canonical"', false)->assertSee('CreativeWork');
            }
        }
        $this->get('/de/')->assertNotFound();
    }

    public function test_games_page_counts_each_browser_once_per_tehran_day_and_ignores_bots(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 12:00:00', 'Asia/Tehran'));
        try {
            $firstVisit = $this->get('/exxagames')->assertOk()->assertDontSee('بازدیدکنندهٔ یکتای امروز');
            $token = $firstVisit->getCookie('exxa_visitor')?->getValue();
            $this->assertMatchesRegularExpression('/^[a-f0-9]{32}$/', $token ?? '');

            $this->withCookie('exxa_visitor', $token)->get('/en/exxagames/')->assertOk()->assertDontSee('Unique visitors today');
            $this->withCookie('exxa_visitor', str_repeat('b', 32))->get('/exxagames')->assertOk()->assertDontSee('بازدیدکنندهٔ یکتای امروز');
            $this->assertDatabaseCount('game_page_daily_visitors', 2);

            Carbon::setTestNow(Carbon::parse('2026-11-12 00:01:00', 'Asia/Tehran'));
            $this->withCookie('exxa_visitor', $token)->get('/exxagames')->assertOk()->assertDontSee('بازدیدکنندهٔ یکتای امروز');
            $this->withHeader('User-Agent', 'Googlebot')->get('/exxagames')->assertOk();
            $this->assertDatabaseCount('game_page_daily_visitors', 1);
            $this->admin();
            $this->get('/admin/analytics/')->assertOk()->assertSee('بازدیدکنندگان یکتای صفحهٔ بازی‌ها')->assertSee('2026-11-12');
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_upgrade_migration_adds_exxa_biz_to_existing_projects_without_overwriting_them(): void
    {
        Project::where('slug', 'exxa-biz')->delete();
        $existing = Project::first();
        $existing->update(['title_en' => 'An existing project']);
        Schema::dropIfExists('game_page_daily_visitors');

        $migration = require base_path('database/migrations/2026_11_11_000001_add_exxa_biz_and_daily_game_visitors.php');
        $migration->up();

        $this->assertSame(10, Project::count());
        $this->assertSame('An existing project', $existing->fresh()->title_en);
        $this->assertDatabaseHas('projects', ['slug' => 'exxa-biz', 'is_published' => 1]);
        $this->assertTrue(Schema::hasTable('game_page_daily_visitors'));
    }

    public function test_sitemap_omits_unpublished_projects_and_preserves_verification(): void
    {
        $project = Project::first();
        $project->update(['is_published' => false]);
        $this->get('/sitemap.xml')->assertOk()->assertDontSee('/projects/'.$project->slug.'/')->assertSee('/en/')->assertSee('/fa/')->assertSee('/exxagames');
        $this->get('/fa/projects/exxa-biz/')->assertOk()->assertSee('اکسا بیز')->assertSee('هماهنگی تیم')->assertDontSee('Flutter')->assertDontSee('Django');
        $this->get('/fa/projects/'.$project->slug.'/')->assertNotFound();
        $this->get('/robots.txt')->assertSee('Disallow: /admin/');
        $this->get('/google16981d75615e4dd5.html')->assertSee('google-site-verification:');
    }

    public function test_contact_validation_digits_honeypot_and_escaping(): void
    {
        $data = ['name' => '<script>alert(1)</script>', 'phone' => '۰۹۱۲۳۴۵۶۷۸۹', 'message' => 'A valid project request.'];
        $this->post('/fa/', $data)->assertRedirect('/fa/#contact');
        $this->assertDatabaseHas('contact_inquiries', ['phone' => '09123456789', 'language' => 'fa']);
        $this->post('/en/', $data + ['website' => 'spam'])->assertSessionHasErrors('website');
        $this->post('/en/', ['phone' => ['bad']])->assertSessionHasErrors();
        $this->assertSame(1, ContactInquiry::count());
        $this->admin();
        $inquiry = ContactInquiry::first();
        $this->get('/admin/inquiries/'.$inquiry->id.'/')->assertOk()->assertSee('&lt;script&gt;', false)->assertDontSee('<script>alert(1)</script>', false);
    }

    public function test_source_attribution_preserves_google_over_internal_navigation_and_excludes_bots(): void
    {
        $this->withHeader('Referer', 'https://www.google.com/search?q=private')->get('/fa/')->assertOk();
        $this->assertDatabaseHas('visit_source_dailies', ['category' => 'search', 'domain' => 'google.com', 'views' => 1]);
        $this->assertDatabaseCount('site_visit_dailies', 1);
        $this->withHeader('User-Agent', 'Googlebot')->get('/en/')->assertOk();
        $this->assertSame(1, (int) DB::table('site_visit_dailies')->sum('views'));
        $this->withHeader('User-Agent', 'Mozilla/5.0')->withHeader('Referer', 'https://example.org/private?token=secret')->get('/en/?utm_source=instagram&utm_medium=social&utm_campaign=launch')->assertOk();
        $this->assertDatabaseHas('visit_source_dailies', ['domain' => 'example.org', 'utm_source' => 'instagram', 'utm_campaign' => 'launch']);
        $this->get('/fa/?utm_source[]=bad')->assertOk();
    }

    public function test_every_admin_page_renders_and_access_is_restricted(): void
    {
        $this->get('/admin/')->assertRedirect('/admin/login');
        $user = $this->admin();
        $project = Project::first();
        foreach (['/admin/', '/admin/projects/', '/admin/projects/create/', '/admin/projects/'.$project->id.'/edit/', '/admin/projects/'.$project->id.'/media/create/', '/admin/founder/', '/admin/site/', '/admin/inquiries/', '/admin/users/', '/admin/security/', '/admin/audit/'] as $path) {
            $this->get($path)->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        $this->get('/admin/analytics/')->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow')->assertSee('بازدیدکنندگان یکتای صفحهٔ بازی‌ها');
        $user->update(['role' => 'editor']);
        foreach (['/admin/analytics/', '/admin/users/', '/admin/audit/'] as $path) {
            $this->get($path)->assertForbidden();
        }
        $user->update(['is_active' => false]);
        $this->get('/admin/')->assertRedirect('/admin/login/');
    }

    public function test_project_gallery_media_validation_and_storage_cleanup(): void
    {
        Storage::fake('media');
        $this->admin();
        $project = Project::first();
        $data = $project->only(['slug', 'title_fa', 'title_en', 'summary_fa', 'summary_en', 'year', 'order', 'accent_color']);
        $data['cover_image'] = UploadedFile::fake()->image('cover.jpg', 300, 300);
        $data['is_published'] = '1';
        $this->post('/admin/projects/'.$project->id.'/edit/', $data)->assertSessionHasNoErrors()->assertRedirect();
        $project->refresh();
        Storage::disk('media')->assertExists($project->cover_image);
        $this->post('/admin/projects/'.$project->id.'/media/create/', ['order' => 0])->assertSessionHasErrors('image');
        $this->post('/admin/projects/'.$project->id.'/media/create/', ['order' => 0, 'image' => UploadedFile::fake()->image('test.png')])->assertSessionHasNoErrors()->assertRedirect();
        $item = $project->mediaItems()->first();
        Storage::disk('media')->assertExists($item->image);
        $this->post('/admin/projects/'.$project->id.'/media/'.$item->id.'/delete/')->assertRedirect();
        Storage::disk('media')->assertMissing($item->image);
        $this->post('/admin/projects/'.$project->id.'/edit/', $data + ['external_url' => 'javascript:alert(1)'])->assertSessionHasErrors('external_url');
        $old = $project->cover_image;
        unset($data['cover_image']);
        $data['remove_cover_image'] = 1;
        $this->post('/admin/projects/'.$project->id.'/edit/', $data)->assertSessionHasNoErrors();
        Storage::disk('media')->assertMissing($old);
    }

    public function test_login_and_password_change_invalidate_other_sessions_and_last_owner_is_protected(): void
    {
        $user = $this->admin();
        $this->post('/admin/users/'.$user->id.'/', ['name' => 'Owner', 'email' => $user->email, 'role' => 'editor', 'is_active' => 1])->assertSessionHasErrors('role');
        $this->post('/admin/security/', ['current_password' => 'wrong', 'password' => 'a-new-strong-password', 'password_confirmation' => 'a-new-strong-password'])->assertSessionHasErrors('current_password');
        $this->post('/admin/security/', ['current_password' => 'a-strong-password', 'password' => 'a-new-strong-password', 'password_confirmation' => 'a-new-strong-password'])->assertSessionHasNoErrors();
        $this->get('/admin/')->assertOk();
        $this->post('/admin/logout/')->assertRedirect();
        $this->post('/admin/login/', ['email' => $user->email, 'password' => 'a-new-strong-password'])->assertRedirect('/admin/');
        $this->get('/admin/')->assertOk();
    }

    public function test_seed_is_idempotent_and_does_not_overwrite_admin_edits(): void
    {
        $project = Project::first();
        $project->update(['title_en' => 'An edited title']);
        $this->seed();
        $this->assertSame(10, Project::count());
        $this->assertSame('An edited title', $project->fresh()->title_en);
        Project::query()->delete();
        $this->seed();
        $this->assertSame(0, Project::count());
        $this->assertSame(1, Founder::count());
    }
}
