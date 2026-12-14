@extends('admin.layout')
@section('title','درخواست‌های پروژه')
@section('content')
<div class="page-heading"><div><h1>درخواست‌های پروژه</h1><p>پیام‌های دریافت‌شده از فرم شروع همکاری.</p></div></div>
<form class="filter-form" method="get"><label class="sr-only" for="q">جست‌وجوی درخواست</label><input id="q" name="q" value="{{ $q }}" placeholder="نام، شماره، ایمیل یا شرکت…" maxlength="100"><label class="sr-only" for="status">وضعیت</label><select id="status" name="status"><option value="">همه درخواست‌ها</option value="unread" @selected(request('status')==='unread')>بررسی‌نشده</option></select><button class="button secondary">نمایش</button></form>
<section class="panel table-scroll"><table><thead><tr><th>نام</th><th>شماره تماس</th><th>شرکت</th><th>زبان</th><th>تاریخ</th><th>وضعیت</th></tr></thead><tbody>@forelse($inquiries as $inquiry)<tr><td><a class="table-title" href="/admin/inquiries/{{ $inquiry->id }}/">{{ $inquiry->name }}</a></td><td dir="ltr">{{ $inquiry->phone }}</td><td>{{ $inquiry->company?:'—' }}</td><td>{{ $inquiry->language==='fa'?'فارسی':'English' }}</td><td class="number">{{ $inquiry->created_at->format('Y/m/d H:i') }}</td><td><span class="badge {{ !$inquiry->is_read?'new-badge':'' }}">{{ $inquiry->is_read?'بررسی‌شده':'جدید' }}</span></td></tr>@empty<tr><td colspan="6" class="empty-state">درخواستی با این مشخصات پیدا نشد.</td></tr>@endforelse</tbody></table></section>
@include('admin.pagination',['paginator'=>$inquiries])
@endsection
