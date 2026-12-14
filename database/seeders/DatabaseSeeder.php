<?php

namespace Database\Seeders;

use App\Models\Founder;
use App\Models\Project;
use App\Models\SiteProfile;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // A saved profile is the installation marker. Even an intentionally empty
        // project list must survive the next deployment.
        if (SiteProfile::exists()) {
            return;
        }
        $data = json_decode(file_get_contents(resource_path('content/seed.json')), true, 512, JSON_THROW_ON_ERROR);
        foreach ($data['site'] as $row) {
            SiteProfile::firstOrCreate(['id' => 1], $row);
        }
        if (! Founder::exists()) {
            foreach ($data['founders'] as $row) {
                Founder::create($row);
            }
        }
        // Seeding is an initial installation step; never overwrite an administrator's edits.
        if (! Project::exists()) {
            foreach ($data['projects'] as $row) {
                Project::create($row);
            }
        }
    }
}
