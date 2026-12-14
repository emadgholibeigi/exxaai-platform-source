@extends('admin.layout')
@section('title','رسانهٔ پروژه')
@section('content')
<div class="page-heading"><div><a class="breadcrumb" href="/admin/projects/{{ $project->id }}/edit/">{{ $project->title_fa }} /</a><h1>{{ $item->exists?'ویرایش رسانه':'رسانهٔ جدید' }}</h1></div></div>
<form method="post" enctype="multipart/form-data" class="panel form-panel">@csrf<div class="field-grid"><x-admin-upload name="image" label="تصویر" :value="$item->image" /><x-admin-upload name="video" label="ویدئو" :value="$item->video" :video="true" /><x-admin-field name="caption_fa" label="توضیح فارسی" :value="$item->caption_fa" maxlength="220" /><x-admin-field name="caption_en" label="توضیح انگلیسی" :value="$item->caption_en" dir="ltr" maxlength="220" /><x-admin-field name="order" label="ترتیب نمایش" :value="$item->order" type="number" min="0" max="65535" required /></div><div class="form-actions"><button class="button">ذخیره رسانه</button><a href="/admin/projects/{{ $project->id }}/edit/">بازگشت به پروژه</a></div></form>
@if($item->exists)<form class="danger-zone" method="post" action="/admin/projects/{{ $project->id }}/media/{{ $item->id }}/delete/" data-confirm="این رسانه حذف شود؟">@csrf<button class="button danger">حذف رسانه</button></form>@endif
@endsection
