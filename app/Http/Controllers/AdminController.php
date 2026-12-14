<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ContactInquiry;
use App\Models\Founder;
use App\Models\Project;
use App\Models\ProjectMedia;
use App\Models\SiteProfile;
use App\Models\User;
use App\Services\MediaStorage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    private function owner(Request $request): void
    {
        abort_unless($request->user()->isOwner(), 403);
    }

    private function audit(Request $request, string $action, array $details = []): void
    {
        AuditLog::create(['user_id' => $request->user()->id, 'action' => $action, 'details' => $details]);
    }

    public function dashboard(Request $request)
    {
        return view('admin.dashboard', [
            'projectCount' => Project::count(), 'publishedCount' => Project::where('is_published', true)->count(),
            'unreadCount' => ContactInquiry::where('is_read', false)->count(),
            'recentInquiries' => ContactInquiry::latest()->limit(5)->get(),
            'projects' => Project::orderBy('order')->orderBy('id')->limit(9)->get(),
            'todayViews' => $request->user()->isOwner() ? (int) DB::table('site_visit_dailies')->where('date', now()->toDateString())->value('views') : null,
        ]);
    }

    public function projects(Request $request)
    {
        $q = mb_substr((is_string($request->query('q')) ? $request->query('q') : ''), 0, 100);
        $projects = Project::query()->when($q, fn ($query) => $query->where(fn ($sub) => $sub->where('title_fa', 'like', '%'.$q.'%')->orWhere('title_en', 'like', '%'.$q.'%')->orWhere('slug', 'like', '%'.$q.'%')))->orderBy('order')->orderBy('id')->paginate(25)->withQueryString();

        return view('admin.projects', compact('projects', 'q'));
    }

    public function projectForm(?Project $project = null)
    {
        $project = $project ?? new Project(['is_featured' => true, 'is_published' => true, 'order' => Project::max('order') + 1, 'accent_color' => '#8B5CF6', 'year' => (int) now()->year]);
        $project->loadMissing('mediaItems');

        return view('admin.project', compact('project'));
    }

    public function saveProject(Request $request, MediaStorage $media, ?Project $project = null)
    {
        $project ??= new Project;
        $rules = [
            'slug' => ['required', 'string', 'max:180', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('projects', 'slug')->ignore($project->id)],
            'title_fa' => ['required', 'string', 'max:160'], 'title_en' => ['required', 'string', 'max:160'],
            'kicker_fa' => ['nullable', 'string', 'max:160'], 'kicker_en' => ['nullable', 'string', 'max:160'],
            'summary_fa' => ['required', 'string', 'max:20000'], 'summary_en' => ['required', 'string', 'max:20000'],
            'description_fa' => ['nullable', 'string', 'max:100000'], 'description_en' => ['nullable', 'string', 'max:100000'],
            'external_url' => ['nullable', 'url:http,https', 'max:2048'], 'tech_stack' => ['nullable', 'string', 'max:300'],
            'year' => ['nullable', 'integer', 'between:1900,2200'], 'order' => ['required', 'integer', 'between:0,65535'],
            'accent_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'cover_image' => MediaStorage::imageRules(), 'preview_video' => MediaStorage::videoRules(),
        ];
        $data = $request->validate($rules);
        unset($data['cover_image'],$data['preview_video']);
        foreach (['kicker_fa', 'kicker_en', 'description_fa', 'description_en', 'external_url', 'tech_stack'] as $field) {
            $data[$field] = $data[$field] ?? '';
        }
        $data['is_featured'] = $request->boolean('is_featured');
        $data['is_published'] = $request->boolean('is_published');
        $media->save($project, $data, $request, ['cover_image' => 'projects/covers', 'preview_video' => 'projects/videos']);
        $this->audit($request, 'project.saved', ['id' => $project->id, 'slug' => $project->slug]);

        return redirect('/admin/projects/'.$project->id.'/edit/')->with('notice', 'پروژه ذخیره شد.');
    }

    public function toggleProject(Request $request, Project $project)
    {
        $data = $request->validate(['field' => ['required', Rule::in(['is_published', 'is_featured'])]]);
        $field = $data['field'];
        $project->$field = ! $project->$field;
        $project->save();
        $this->audit($request, 'project.visibility', ['id' => $project->id, 'field' => $field, 'value' => $project->$field]);

        return back()->with('notice', 'وضعیت پروژه به‌روز شد.');
    }

    public function deleteProject(Request $request, Project $project, MediaStorage $media)
    {
        $files = [$project->cover_image, $project->preview_video];
        foreach ($project->mediaItems as $item) {
            $files[] = $item->image;
            $files[] = $item->video;
        }
        $id = $project->id;
        $project->delete();
        foreach ($files as $file) {
            $media->delete($file);
        }
        $this->audit($request, 'project.deleted', ['id' => $id]);

        return redirect('/admin/projects/')->with('notice', 'پروژه حذف شد.');
    }

    public function mediaForm(Project $project, ?ProjectMedia $item = null)
    {
        if ($item) {
            abort_unless($item->project_id === $project->id, 404);
        }
        $item ??= new ProjectMedia(['project_id' => $project->id, 'order' => 0]);

        return view('admin.media', compact('project', 'item'));
    }

    public function saveMedia(Request $request, Project $project, MediaStorage $media, ?ProjectMedia $item = null)
    {
        if ($item) {
            abort_unless($item->project_id === $project->id, 404);
        }
        $item ??= new ProjectMedia(['project_id' => $project->id]);
        $data = $request->validate(['caption_fa' => ['nullable', 'string', 'max:220'], 'caption_en' => ['nullable', 'string', 'max:220'], 'order' => ['required', 'integer', 'between:0,65535'], 'image' => MediaStorage::imageRules(), 'video' => MediaStorage::videoRules()]);
        $hasImage = $request->hasFile('image') || ($item->image && ! $request->boolean('remove_image'));
        $hasVideo = $request->hasFile('video') || ($item->video && ! $request->boolean('remove_video'));
        if (! $hasImage && ! $hasVideo) {
            return back()->withErrors(['image' => 'یک تصویر یا ویدئو انتخاب کنید.'])->withInput();
        }
        unset($data['image'],$data['video']);
        $data['caption_fa'] = $data['caption_fa'] ?? '';
        $data['caption_en'] = $data['caption_en'] ?? '';
        $media->save($item, $data, $request, ['image' => 'projects/gallery', 'video' => 'projects/gallery-videos']);
        $this->audit($request, 'media.saved', ['id' => $item->id, 'project' => $project->id]);

        return redirect('/admin/projects/'.$project->id.'/edit/')->with('notice', 'رسانه ذخیره شد.');
    }

    public function deleteMedia(Request $request, Project $project, ProjectMedia $item, MediaStorage $media)
    {
        abort_unless($item->project_id === $project->id, 404);
        $files = [$item->image, $item->video];
        $id = $item->id;
        $item->delete();
        foreach ($files as $file) {
            $media->delete($file);
        }
        $this->audit($request, 'media.deleted', ['id' => $id]);

        return redirect('/admin/projects/'.$project->id.'/edit/')->with('notice', 'رسانه حذف شد.');
    }

    public function founderForm()
    {
        return view('admin.founder', ['founder' => Founder::where('is_active', true)->first() ?? Founder::first() ?? new Founder]);
    }

    public function saveFounder(Request $request, MediaStorage $media)
    {
        $rules = ['portrait' => MediaStorage::imageRules(), 'email' => ['nullable', 'email', 'max:254'], 'linkedin_url' => ['nullable', 'url:http,https', 'max:2048']];
        foreach (['fa', 'en'] as $lang) {
            foreach (['name' => 120, 'role' => 120, 'bio' => 20000, 'quote' => 280] as $field => $limit) {
                $rules[$field.'_'.$lang] = [$field === 'quote' ? 'nullable' : 'required', 'string', 'max:'.$limit];
            }
        }
        $data = $request->validate($rules);
        unset($data['portrait']);
        foreach (['quote_fa', 'quote_en', 'email', 'linkedin_url'] as $field) {
            $data[$field] = $data[$field] ?? '';
        }
        $data['is_active'] = $request->boolean('is_active');
        $founder = Founder::where('is_active', true)->first() ?? Founder::first() ?? new Founder;
        $media->save($founder, $data, $request, ['portrait' => 'founders']);
        if ($founder->is_active) {
            Founder::where('id', '!=', $founder->id)->update(['is_active' => false]);
        }
        $this->audit($request, 'founder.saved', ['id' => $founder->id]);

        return back()->with('notice', 'پروفایل بنیان‌گذار ذخیره شد.');
    }

    public function siteForm()
    {
        return view('admin.site', ['site' => SiteProfile::firstOrNew(['id' => 1])]);
    }

    public function saveSite(Request $request)
    {
        $rules = ['email' => ['required', 'email', 'max:254'], 'location_fa' => ['required', 'string', 'max:160'], 'location_en' => ['required', 'string', 'max:160']];
        foreach (['instagram', 'linkedin', 'x', 'telegram'] as $channel) {
            $rules[$channel.'_url'] = ['nullable', 'url:http,https', 'max:2048'];
        }
        $data = $request->validate($rules);
        foreach ($data as $key => $value) {
            $data[$key] = $value ?? '';
        }
        SiteProfile::updateOrCreate(['id' => 1], $data);
        $this->audit($request, 'site.saved');

        return back()->with('notice', 'اطلاعات سایت ذخیره شد.');
    }

    public function inquiries(Request $request)
    {
        $q = mb_substr((is_string($request->query('q')) ? $request->query('q') : ''), 0, 100);
        $inquiries = ContactInquiry::query()->when($request->query('status') === 'unread', fn ($query) => $query->where('is_read', false))->when($q, fn ($query) => $query->where(fn ($sub) => $sub->where('name', 'like', '%'.$q.'%')->orWhere('phone', 'like', '%'.$q.'%')->orWhere('email', 'like', '%'.$q.'%')->orWhere('company', 'like', '%'.$q.'%')))->latest()->paginate(25)->withQueryString();

        return view('admin.inquiries', compact('inquiries', 'q'));
    }

    public function inquiry(ContactInquiry $inquiry)
    {
        return view('admin.inquiry', compact('inquiry'));
    }

    public function readInquiry(Request $request, ContactInquiry $inquiry)
    {
        $inquiry->update(['is_read' => ! $inquiry->is_read]);
        $this->audit($request, 'inquiry.read', ['id' => $inquiry->id]);

        return back()->with('notice', 'وضعیت درخواست تغییر کرد.');
    }

    public function deleteInquiry(Request $request, ContactInquiry $inquiry)
    {
        $this->owner($request);
        $id = $inquiry->id;
        $inquiry->delete();
        $this->audit($request, 'inquiry.deleted', ['id' => $id]);

        return redirect('/admin/inquiries/')->with('notice', 'درخواست حذف شد.');
    }

    public function analytics(Request $request)
    {
        $this->owner($request);
        $start = now()->subDays(29)->toDateString();
        $today = now()->toDateString();
        $sources = DB::table('visit_source_dailies')->whereBetween('date', [$start, $today])->select('category', 'domain', 'utm_source', 'utm_medium', 'utm_campaign')->selectRaw('SUM(views) as views')->groupBy('category', 'domain', 'utm_source', 'utm_medium', 'utm_campaign')->orderByDesc('views')->limit(50)->get();
        $days = DB::table('site_visit_dailies')->orderByDesc('date')->limit(90)->get();
        $gameDays = DB::table('game_page_daily_visitors')->whereBetween('visit_date', [$start, $today])->selectRaw('visit_date as date, COUNT(*) as visitors')->groupBy('visit_date')->orderByDesc('visit_date')->limit(30)->get();
        $pages = DB::table('page_visit_dailies')->whereBetween('date', [$start, $today])->select('path', 'language')->selectRaw('SUM(views) as views')->groupBy('path', 'language')->orderByDesc('views')->limit(20)->get();

        return view('admin.analytics', [
            'total' => (int) DB::table('site_visit_dailies')->sum('views'),
            'month' => (int) DB::table('site_visit_dailies')->whereBetween('date', [$start, $today])->sum('views'),
            'today' => (int) DB::table('site_visit_dailies')->where('date', $today)->value('views'),
            'online' => DB::table('active_visitors')->where('last_seen', '>=', now()->subMinutes(5))->count(),
            'gamesToday' => (int) DB::table('game_page_daily_visitors')->where('visit_date', $today)->count(),
            'gamesMonth' => (int) DB::table('game_page_daily_visitors')->whereBetween('visit_date', [$start, $today])->count(),
            'gameDays' => $gameDays,
            'sources' => $sources, 'days' => $days, 'pages' => $pages,
        ]);
    }

    public function users(Request $request)
    {
        $this->owner($request);

        return view('admin.users', ['users' => User::orderBy('id')->get()]);
    }

    public function saveUser(Request $request, ?User $user = null)
    {
        $this->owner($request);
        $user ??= new User;
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['required', 'email', 'max:254', Rule::unique('users')->ignore($user->id)], 'role' => ['required', Rule::in(['owner', 'editor'])], 'password' => [$user->exists ? 'nullable' : 'required', 'string', 'min:12', 'max:128']]);
        $data['email'] = mb_strtolower($data['email']);
        $data['is_active'] = $request->boolean('is_active');
        if (empty($data['password'])) {
            unset($data['password']);
        }
        DB::transaction(function () use ($user, $data, $request) {
            // Serialize owner changes so concurrent requests cannot remove the last owner.
            $owners = User::where('role', 'owner')->where('is_active', true)->lockForUpdate()->get();
            if ($user->exists && $owners->contains('id', $user->id) && (! $data['is_active'] || $data['role'] !== 'owner') && $owners->count() === 1) {
                throw ValidationException::withMessages(['role' => 'حداقل یک مدیر اصلی فعال باید باقی بماند.']);
            }
            $user->fill($data)->save();
            $this->audit($request, 'user.saved', ['id' => $user->id]);
        });

        return back()->with('notice', 'حساب کاربری ذخیره شد.');
    }

    public function security()
    {
        return view('admin.security');
    }

    public function savePassword(Request $request)
    {
        $data = $request->validate(['current_password' => ['required', 'current_password'], 'password' => ['required', 'confirmed', 'string', 'min:12', 'max:128']]);
        $request->user()->update(['password' => $data['password']]);
        $request->session()->put('auth_password_hash', $request->user()->password);
        $request->session()->regenerate();
        $this->audit($request, 'user.password_changed');

        return back()->with('notice', 'رمز عبور تغییر کرد. نشست‌های دیگر پس از مراجعهٔ بعدی خارج می‌شوند.');
    }

    public function auditLog(Request $request)
    {
        $this->owner($request);

        return view('admin.audit', ['events' => AuditLog::latest()->paginate(50)]);
    }
}
