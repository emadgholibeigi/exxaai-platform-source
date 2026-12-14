@props(['name','label','value'=>'','video'=>false])
<div class="field upload-field">
<label for="file_{{ $name }}">{{ $label }}</label>
@if($value)
@if(!$video)<img class="upload-preview" src="/media/{{ $value }}" alt="{{ $label }}" loading="lazy">@endif
<a href="/media/{{ $value }}" target="_blank" rel="noopener">مشاهده فایل فعلی ↗</a>
<label class="check"><input type="checkbox" name="remove_{{ $name }}" value="1" @checked(old('remove_'.$name))>حذف فایل فعلی</label>
@endif
<input type="file" id="file_{{ $name }}" name="{{ $name }}" accept="{{ $video?'video/mp4,video/webm,video/quicktime':'image/jpeg,image/png,image/webp' }}">
<small class="field-help">{{ $video?'MP4، WebM یا MOV؛ حداکثر ۱۰۰ مگابایت و تا سقف مجاز هاست':'JPEG، PNG یا WebP؛ حداکثر ۸ مگابایت' }}</small>
@error($name)<small class="field-error">{{ $message }}</small>@enderror
</div>
