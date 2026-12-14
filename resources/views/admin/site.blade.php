@extends('admin.layout')
@section('title','اطلاعات سایت')
@section('content')
<div class="page-heading"><div><h1>اطلاعات سایت</h1><p>مشخصات عمومی و پیوندهای شبکه‌های اجتماعی.</p></div></div>
<form method="post" class="panel form-panel">@csrf<div class="field-grid"><x-admin-field name="email" label="ایمیل عمومی" type="email" :value="$site->email" dir="ltr" required /><div></div><x-admin-field name="location_fa" label="موقعیت فارسی" :value="$site->location_fa" required maxlength="160" /><x-admin-field name="location_en" label="موقعیت انگلیسی" :value="$site->location_en" dir="ltr" required maxlength="160" />@foreach(['instagram'=>'Instagram','linkedin'=>'LinkedIn','x'=>'X','telegram'=>'Telegram'] as $key=>$label)<x-admin-field name="{{ $key }}_url" label="{{ $label }}" type="url" :value="$site->{$key.'_url'}" dir="ltr" maxlength="2048" />@endforeach</div><div class="form-actions"><button class="button">ذخیره اطلاعات</button></div></form>
@endsection
