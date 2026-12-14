<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_published' => 'boolean', 'is_featured' => 'boolean', 'year' => 'integer', 'order' => 'integer'];
    }

    public function mediaItems(): HasMany
    {
        return $this->hasMany(ProjectMedia::class)->orderBy('order')->orderBy('id');
    }
}
