<?php

namespace App\Http\Controllers;

use App\Models\ContactInquiry;
use App\Models\Founder;
use App\Models\Project;
use App\Services\DailyGameVisits;
use App\Services\Showcase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;

class ShowcaseController extends Controller
{
    public function games(Request $request, string $lang, Showcase $views, DailyGameVisits $dailyGameVisits)
    {
        $context = $views->context($request, $lang);
        $context['games_page'] = true;
        $context['games'] = $views->games($lang);
        $dailyGameVisits->record($request);

        return response($views->render('showcase/games.twig', $context));
    }

    public function home(Request $request, string $lang, Showcase $views)
    {
        $context = $views->context($request, $lang);
        $context['projects'] = Project::where('is_published', true)->where('is_featured', true)->orderBy('order')->orderBy('id')->get()->map(fn ($project) => $views->project($project, $lang))->all();
        $founder = Founder::where('is_active', true)->first();
        $context['ceo'] = $founder ? $views->localize($founder->toArray(), ['name', 'role', 'bio', 'quote'], $lang) : null;
        if ($context['ceo']) {
            $context['ceo']['portrait'] = $views->upload($founder->portrait);
        }
        $context['structured_data'] = $views->structured($context);

        return response($views->render('showcase/home.twig', $context));
    }

    public function project(Request $request, string $lang, string $slug, Showcase $views)
    {
        $context = $views->context($request, $lang);
        $model = Project::where('slug', $slug)->where('is_published', true)->with('mediaItems')->firstOrFail();
        $context['project'] = $views->project($model, $lang);
        $context['media_items'] = $model->mediaItems->map(function ($item) use ($views, $lang) {
            $data = $views->localize($item->toArray(), ['caption'], $lang);
            $data['image'] = $views->upload($item->image);
            $data['video'] = $views->upload($item->video);

            return $data;
        })->all();
        $projects = Project::where('is_published', true)->orderBy('order')->orderBy('id')->get();
        if ($projects->count() > 1) {
            $index = $projects->search(fn ($project) => $project->id === $model->id);
            $context['previous_project'] = $views->project($projects[($index - 1 + $projects->count()) % $projects->count()], $lang);
            $context['next_project'] = $views->project($projects[($index + 1) % $projects->count()], $lang);
        }
        $context['structured_data'] = $views->structured($context);

        return response($views->render('showcase/project_detail.twig', $context));
    }

    public function contact(Request $request, string $lang)
    {
        abort_unless(in_array($lang, ['fa', 'en'], true), 404);
        $key = 'contact:'.hash_hmac('sha256', (string) $request->ip(), config('app.key'));
        if (RateLimiter::tooManyAttempts($key, 10)) {
            abort(429, $lang === 'fa' ? 'کمی بعد دوباره تلاش کنید.' : 'Please try again later.');
        }
        RateLimiter::hit($key, 3600);
        $phone = strtr(is_string($request->input('phone')) ? $request->input('phone') : '', array_combine(preg_split('//u', '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', -1, PREG_SPLIT_NO_EMPTY), str_split('01234567890123456789')));
        $phone = preg_replace('/[\s()\-]+/u', '', $phone);
        $request->merge(['phone' => $phone]);
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:2', 'max:120'], 'phone' => ['required', 'string', 'regex:/^\+?[0-9]{10,15}$/'],
            'email' => ['nullable', 'email', 'max:254'], 'company' => ['nullable', 'string', 'max:160'],
            'message' => ['required', 'string', 'min:10', 'max:10000'], 'website' => ['nullable', 'size:0'],
        ], $lang === 'fa' ? ['required' => 'این بخش را کامل کنید.', 'phone.regex' => 'شماره تماس معتبر وارد کنید.', 'min' => 'توضیح بیشتری وارد کنید.', 'max' => 'متن واردشده طولانی است.', 'email.email' => 'ایمیل معتبر وارد کنید.'] : []);
        if ($validator->fails()) {
            return redirect('/'.$lang.'/#contact')->withErrors($validator)->withInput($request->except('_token', 'website'));
        }
        $data = $validator->validated();
        unset($data['website']);
        foreach (['email', 'company'] as $field) {
            $data[$field] = $data[$field] ?? '';
        }
        ContactInquiry::create($data + ['language' => $lang]);

        return redirect('/'.$lang.'/#contact')->with('notice', $lang === 'fa' ? 'درخواست پروژه ثبت شد؛ پس از بررسی با شما تماس می‌گیریم.' : 'Project request received. We will review it and contact you soon.');
    }
}
