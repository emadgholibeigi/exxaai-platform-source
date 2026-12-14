@props(['name','label','value'=>'','type'=>'text','help'=>null,'id'=>null,'restore'=>true])
@php($fieldId = $id ?? 'field_'.$name)
<div class="field">
<label for="{{ $fieldId }}">{{ $label }}@if($attributes->has('required'))<span class="required" aria-hidden="true"> *</span>@endif</label>
@if($type==='textarea')
<textarea id="{{ $fieldId }}" name="{{ $name }}" rows="{{ $attributes->get('rows',5) }}" {{ $attributes->except('rows') }} @error($name) aria-invalid="true" @enderror>{{ ($restore ? old($name,$value) : $value) }}</textarea>
@else
<input id="{{ $fieldId }}" name="{{ $name }}" type="{{ $type }}" value="{{ $type==='password'?'':($restore ? old($name,$value) : $value) }}" {{ $attributes }} @error($name) aria-invalid="true" @enderror>
@endif
@if($help)<small class="field-help">{{ $help }}</small>@endif
@error($name)<small class="field-error">{{ $message }}</small>@enderror
</div>
