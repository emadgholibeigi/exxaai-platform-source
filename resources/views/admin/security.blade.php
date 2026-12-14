@extends('admin.layout')
@section('title','رمز عبور من')
@section('content')
<div class="page-heading"><div><h1>رمز عبور من</h1><p>رمزی با حداقل ۱۲ نویسه انتخاب کنید که در سرویس‌های دیگر استفاده نمی‌کنید.</p></div></div>
<form method="post" class="panel form-panel narrow">@csrf<x-admin-field name="current_password" label="رمز فعلی" type="password" autocomplete="current-password" required /><x-admin-field name="password" label="رمز جدید" type="password" autocomplete="new-password" required minlength="12" maxlength="128" /><x-admin-field name="password_confirmation" label="تکرار رمز جدید" type="password" autocomplete="new-password" required minlength="12" maxlength="128" /><div class="form-actions"><button class="button">تغییر رمز عبور</button></div></form>
@endsection
