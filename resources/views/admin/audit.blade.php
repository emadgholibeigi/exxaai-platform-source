@extends('admin.layout')
@section('title','تاریخچه تغییرات')
@section('content')
<div class="page-heading"><div><h1>تاریخچه تغییرات</h1><p>ثبت تغییرهای مدیریتی؛ محتوای پیام‌ها و رمزها در این فهرست ذخیره نمی‌شود.</p></div></div>
<section class="panel table-scroll"><table><thead><tr><th>تاریخ</th><th>مدیر</th><th>تغییر</th><th>شناسهٔ مورد</th></tr></thead><tbody>@forelse($events as $event)<tr><td class="number">{{ $event->created_at->format('Y/m/d H:i:s') }}</td><td>{{ $event->user_id?'#'.$event->user_id:'انتشار سایت' }}</td><td>{{ ['project.saved'=>'ذخیره پروژه','project.visibility'=>'تغییر انتشار پروژه','project.deleted'=>'حذف پروژه','media.saved'=>'ذخیره رسانه','media.deleted'=>'حذف رسانه','founder.saved'=>'ذخیره پروفایل','site.saved'=>'ذخیره اطلاعات سایت','inquiry.read'=>'تغییر وضعیت درخواست','inquiry.deleted'=>'حذف درخواست','user.saved'=>'ذخیره حساب','user.password_changed'=>'تغییر رمز عبور','release.activated'=>'انتشار نسخه','release.rolled_back'=>'بازگردانی نسخه'][$event->action]??$event->action }}</td><td dir="ltr">{{ $event->details['id']??$event->details['release']??'—' }}</td></tr>@empty<tr><td colspan="4" class="empty-state">تغییرهای بعدی مدیران اینجا ثبت می‌شوند.</td></tr>@endforelse</tbody></table></section>
@include('admin.pagination',['paginator'=>$events])
@endsection
