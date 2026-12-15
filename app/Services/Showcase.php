<?php

namespace App\Services;

use App\Models\Project;
use App\Models\SiteProfile;
use Illuminate\Http\Request;
use Twig\Environment;
use Twig\Loader\FilesystemLoader;
use Twig\Markup;
use Twig\TwigFilter;
use Twig\TwigFunction;

final class Showcase
{
    private array $copy;

    private array $cases;

    private Environment $twig;

    public function __construct()
    {
        $this->copy = json_decode(file_get_contents(resource_path('content/copy.json')), true, 512, JSON_THROW_ON_ERROR);
        $this->cases = json_decode(file_get_contents(resource_path('content/cases.json')), true, 512, JSON_THROW_ON_ERROR);
        $cache = storage_path('framework/views/twig/'.config('app.release', 'dev'));
        if (! is_dir($cache)) {
            mkdir($cache, 0750, true);
        }
        $this->twig = new Environment(new FilesystemLoader(resource_path('views')), ['cache' => $cache, 'auto_reload' => config('app.debug'), 'autoescape' => 'html']);
        $this->twig->addFunction(new TwigFunction('static', fn (string $path) => $this->asset($path)));
        $this->twig->addFunction(new TwigFunction('csrf_field', fn () => new Markup(csrf_field(), 'UTF-8')));
        $this->twig->addFunction(new TwigFunction('jsonld', fn ($data) => new Markup(json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP | JSON_THROW_ON_ERROR), 'UTF-8')));
        $this->twig->addFilter(new TwigFilter('add', fn ($value, $amount) => (int) $value + (int) $amount));
        $this->twig->addFilter(new TwigFilter('stringformat', fn ($value, $format) => sprintf('%'.$format, $value)));
        $this->twig->addFilter(new TwigFilter('divisibleby', fn ($value, $divisor) => (int) $divisor !== 0 && (int) $value % (int) $divisor === 0));
        $this->twig->addFilter(new TwigFilter('truncatechars', fn ($value, $length) => mb_strlen($value ?? '') > $length ? mb_substr($value, 0, $length - 1).'…' : ($value ?? '')));
        $this->twig->addFilter(new TwigFilter('linebreaksbr', fn ($value) => new Markup(nl2br(e($value ?? '')), 'UTF-8')));
    }

    public function asset(string $path): string
    {
        return rtrim(config('app.asset_prefix'), '/').'/'.ltrim($path, '/');
    }

    public static function clean(mixed $value): mixed
    {
        if (is_array($value)) {
            return array_map(self::clean(...), $value);
        }

        return is_string($value) ? preg_replace('/[.۔\s]+$/u', '', $value) : $value;
    }

    public function localize(array $data, array $fields, string $lang): array
    {
        foreach ($fields as $field) {
            $data['display_'.$field] = self::clean($data[$field.'_'.$lang] ?? '');
        }

        return $data;
    }

    public function project(Project $model, string $lang): array
    {
        $data = $this->localize($model->toArray(), ['title', 'kicker', 'summary', 'description'], $lang);
        $data['case_meta'] = $this->cases[$model->slug][$lang] ?? $this->cases['default'][$lang];
        $data['tech_items'] = array_values(array_filter(array_map('trim', explode(',', $model->tech_stack))));
        foreach (['cover_image', 'preview_video'] as $field) {
            $data[$field] = $this->upload($model->$field);
        }

        return $data;
    }

    public function games(string $lang): array
    {
        abort_unless(in_array($lang, ['fa', 'en'], true), 404);
        $games = json_decode(file_get_contents(resource_path('content/games.json')), true, 512, JSON_THROW_ON_ERROR);

        return array_map(function (array $game) use ($lang) {
            foreach (['title', 'kicker', 'description', 'platform', 'image_alt'] as $field) {
                $game['display_'.$field] = self::clean($game[$field.'_'.$lang] ?? '');
            }
            $game['display_features'] = self::clean($game['features_'.$lang] ?? []);

            return $game;
        }, $games);
    }

    public function upload(?string $path): ?array
    {
        return $path ? ['url' => '/media/'.implode('/', array_map('rawurlencode', explode('/', $path)))] : null;
    }

    public function context(Request $request, string $lang): array
    {
        abort_unless(in_array($lang, ['fa', 'en'], true), 404);

        return [
            'lang' => $lang, 'other_lang' => $lang === 'fa' ? 'en' : 'fa', 'direction' => $lang === 'fa' ? 'rtl' : 'ltr',
            't' => $this->copy[$lang], 'site' => SiteProfile::first()?->toArray(),
            'site_url' => rtrim(config('app.url'), '/'), 'asset_version' => config('app.release'),
            'games_page' => false,
            'csp_nonce' => $request->attributes->get('csp_nonce'), 'year' => now()->format('Y'), 'request' => ['path' => $request->getPathInfo()],
            'messages' => $request->session()->has('notice') ? [['tags' => 'success', 'message' => $request->session()->get('notice')]] : [],
            'project' => null, 'previous_project' => null, 'next_project' => null,
            'form' => $this->form($request, $lang),
        ];
    }

    private function form(Request $request, string $lang): array
    {
        $result = [];
        $errors = $request->session()->get('errors');
        foreach (['name', 'phone', 'email', 'company', 'message', 'website'] as $name) {
            $old = $request->old($name, '');
            $value = e(is_string($old) ? $old : '');
            $id = 'id_'.$name;
            $attributes = match ($name) {
                'name' => 'autocomplete="name" maxlength="120" required', 'phone' => 'autocomplete="tel" inputmode="tel" dir="ltr" maxlength="20" required', 'email' => 'autocomplete="email" maxlength="254"', 'company' => 'autocomplete="organization" maxlength="160"', default => ''
            };
            $fieldErrors = $errors?->get($name) ?? [];
            $invalid = $fieldErrors ? ' aria-invalid="true" aria-describedby="'.$id.'_error"' : '';
            $html = $name === 'message' ? '<textarea name="message" id="'.$id.'" rows="4" minlength="10" maxlength="10000" required'.$invalid.'>'.$value.'</textarea>' : '<input type="'.($name === 'website' ? 'hidden' : ($name === 'email' ? 'email' : 'text')).'" name="'.$name.'" id="'.$id.'" value="'.$value.'" '.$attributes.$invalid.'>';
            $result[$name] = ['html' => new Markup($html, 'UTF-8'), 'id_for_label' => $id, 'errors' => $fieldErrors];
        }

        return $result;
    }

    public function render(string $template, array $context): string
    {
        return $this->twig->render($template, $context);
    }

    public function structured(array $context): array
    {
        $url = $context['site_url'];
        $lang = $context['lang'];
        $organization = ['@type' => 'Organization', '@id' => $url.'/#organization', 'name' => 'EXXA', 'url' => $url, 'logo' => $url.$this->asset('images/brand/exxa-wordmark.svg')];
        if ($context['site']) {
            $organization['email'] = $context['site']['email'];
            $organization['sameAs'] = array_values(array_filter(array_intersect_key($context['site'], array_flip(['linkedin_url', 'instagram_url', 'x_url', 'telegram_url']))));
        }
        $graph = [$organization, ['@type' => 'WebSite', '@id' => $url.'/#website', 'name' => 'EXXA', 'url' => $url, 'inLanguage' => ['fa', 'en'], 'publisher' => ['@id' => $url.'/#organization']]];
        if ($project = $context['project']) {
            $projectUrl = $url.'/'.$lang.'/projects/'.$project['slug'].'/';
            $graph[] = ['@type' => 'CreativeWork', 'name' => $project['display_title'], 'description' => $project['display_summary'], 'url' => $projectUrl, 'inLanguage' => $lang, 'creator' => ['@id' => $url.'/#organization']];
            $graph[] = ['@type' => 'BreadcrumbList', 'itemListElement' => [['@type' => 'ListItem', 'position' => 1, 'name' => 'EXXA', 'item' => $url.'/'.$lang.'/'], ['@type' => 'ListItem', 'position' => 2, 'name' => $project['display_title'], 'item' => $projectUrl]]];
        }

        return ['@context' => 'https://schema.org', '@graph' => $graph];
    }
}
