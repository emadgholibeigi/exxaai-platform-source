@extends('admin.layout')
@section('title','جزئیات درخواست')
@section('content')
<div class="page-heading"><div><a class="breadcrumb" href="/admin/inquiries/">درخواست‌ها /</a><h1>{{ $inquiry->name }}</h1><p class="number">{{ $inquiry->created_at->format('Y/m/d H:i') }}</p></div><form method="post" action="/admin/inquiries/{{ $inquiry->id }}/read/">@csrf<button class="button secondary">{{ $inquiry->is_read?'علامت‌گذاری به‌عنوان بررسی‌نشده':'علامت‌گذاری به‌عنوان بررسی‌شده' }}</button></form></div>
<section class="panel form-panel"><dl class="detail-grid"><div><dt>شماره تماس</dt><dd dir="ltr">{{ $inquiry->phone }}</dd></div><div><dt>ایمیل</dt><dd dir="ltr">{{ $inquiry->email?:'—' }}</dd></div><div><dt>شرکت / تیم</dt><dd>{{ $inquiry->company?:'—' }}</dd></div><div><dt>زبان فرم</dt><dd>{{ $inquiry->language==='fa'?'فارسی':'English' }}</dd></div></dl><hr><h2>شرح پروژه</h2><div class="inquiry-message">{!! nl2br(e($inquiry->message)) !!}</div></section>
@if(auth()->user()->isOwner())<form class="danger-zone" method="post" action="/admin/inquiries/{{ $inquiry->id }}/delete/" data-confirm="این درخواست برای همیشه حذف شود؟">@csrf<button class="button danger">حذف درخواست</button></form>@endif
@endsection
