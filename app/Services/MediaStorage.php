<?php

namespace App\Services;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

final class MediaStorage
{
    public static function imageRules(): array
    {
        return ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:8192', 'dimensions:max_width=8000,max_height=8000'];
    }

    public static function videoRules(): array
    {
        return ['nullable', 'file', 'mimetypes:video/mp4,video/webm,video/quicktime', 'max:102400'];
    }

    public function save(Model $model, array $attributes, Request $request, array $fields): void
    {
        $new = [];
        $old = [];
        try {
            foreach ($fields as $field => $folder) {
                $prior = $model->$field;
                if ($request->hasFile($field)) {
                    $file = $request->file($field);
                    $extension = match ($file->getMimeType()) {
                        'image/jpeg' => 'jpg','image/png' => 'png','image/webp' => 'webp','video/mp4' => 'mp4','video/webm' => 'webm','video/quicktime' => 'mov',default => throw new \RuntimeException('Unsupported media type')
                    };
                    $path = $file->storeAs($folder, Str::uuid().'.'.$extension, 'media');
                    if (! $path) {
                        throw new \RuntimeException('Unable to store upload');
                    }
                    $attributes[$field] = $path;
                    $new[] = $path;
                    if ($prior) {
                        $old[] = $prior;
                    }
                } elseif ($request->boolean('remove_'.$field)) {
                    $attributes[$field] = '';
                    if ($prior) {
                        $old[] = $prior;
                    }
                }
            }
            DB::transaction(fn () => $model->fill($attributes)->save());
        } catch (\Throwable $error) {
            foreach ($new as $path) {
                Storage::disk('media')->delete($path);
            }
            throw $error;
        }
        foreach ($old as $path) {
            $this->delete($path);
        }
    }

    public function delete(?string $path): void
    {
        if ($path && ! str_contains($path, '..') && preg_match('~^(projects|founders)/[a-zA-Z0-9/._-]+$~', $path)) {
            Storage::disk('media')->delete($path);
        }
    }
}
