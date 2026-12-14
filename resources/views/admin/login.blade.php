@extends('admin.layout')
@section('title','ورود به مدیریت')
@section('content')
<section class="login-card"><span class="utility">EXXA / PRIVATE ACCESS</span><h1>به مدیریت سایت وارد شوید</h1><p>پروژه‌ها، محتوا و درخواست‌های جدید را از اینجا مدیریت کنید.</p>
<form method="post" action="/admin/login/">@csrf
<x-admin-field name="email" label="ایمیل" type="email" autocomplete="username" dir="ltr" required maxlength="254" autofocus />
<x-admin-field name="password" label="رمز عبور" type="password" autocomplete="current-password" required maxlength="128" />
<button class="button full" type="submit">ورود به پنل <span aria-hidden="true">←</span></button>
</form><a class="back-to-site" href="/fa/">بازگشت به سایت ↗</a></section>
@endsection
