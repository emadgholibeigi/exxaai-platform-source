<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light">
<title>@yield('title','مدیریت سایت') · EXXA</title>
<link rel="icon" href="{{ config('app.asset_prefix') }}/images/brand/exxa-favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="{{ config('app.asset_prefix') }}/css/admin.css?v={{ config('app.release') }}">
<script src="{{ config('app.asset_prefix') }}/js/admin.js?v={{ config('app.release') }}" defer></script>
</head>
<body class="@auth control-room @else login-page @endauth">
<a class="skip-admin" href="#admin-main">رفتن به محتوا</a>
@auth
<aside class="sidebar">
<a href="/admin/" class="admin-brand" aria-label="صفحه اصلی مدیریت"><img src="{{ config('app.asset_prefix') }}/images/brand/exxa-wordmark.svg" alt="EXXA"><span>مدیریت محتوا</span></a>
<nav aria-label="مدیریت سایت">
@foreach([['/admin/','نمای کلی','◈'],['/admin/projects/','پروژه‌ها','▧'],['/admin/founder/','بنیان‌گذار','◎'],['/admin/site/','اطلاعات سایت','⌁'],['/admin/inquiries/','درخواست‌های پروژه','↙']] as [$href,$label,$icon])
<a href="{{ $href }}" @if(request()->getPathInfo()===$href || ($href!=='/admin/' && str_starts_with(request()->getPathInfo(),$href))) aria-current="page" @endif><span aria-hidden="true">{{ $icon }}</span>{{ $label }}</a>
@endforeach
@if(auth()->user()->isOwner())
<div class="nav-separator"></div>
@foreach([['/admin/analytics/','آمار بازدید','↗'],['/admin/users/','مدیران سایت','◇'],['/admin/audit/','تاریخچه تغییرات','≋']] as [$href,$label,$icon])
<a href="{{ $href }}" @if(request()->getPathInfo()===$href) aria-current="page" @endif><span aria-hidden="true">{{ $icon }}</span>{{ $label }}</a>
@endforeach
@endif
</nav>
<div class="sidebar-bottom"><a href="/fa/" target="_blank" rel="noopener">مشاهده سایت فارسی ↗</a><a href="/en/" target="_blank" rel="noopener">مشاهده سایت انگلیسی ↗</a></div>
</aside>
<div class="admin-shell">
<header class="admin-top"><div><span class="utility">EXXA / CONTROL ROOM</span><p>@yield('title','مدیریت سایت')</p></div><div class="account"><a href="/admin/security/">{{ auth()->user()->name }}</a><form method="post" action="/admin/logout/">@csrf<button class="link-button" type="submit">خروج</button></form></div></header>
@else
<div class="login-brand"><img src="{{ config('app.asset_prefix') }}/images/brand/exxa-wordmark.svg" alt="EXXA"><span>FROM AI TO X</span></div>
@endauth
<main id="admin-main" class="@auth admin-main @else login-main @endauth">
@if(session('notice'))<div class="notice" role="status">{{ session('notice') }}</div>@endif
@if($errors->any())<div class="form-errors" role="alert"><strong>این موارد را بررسی کنید:</strong><ul>@foreach($errors->all() as $message)<li>{{ $message }}</li>@endforeach</ul></div>@endif
@yield('content')
</main>
@auth</div>@endauth
</body></html>
