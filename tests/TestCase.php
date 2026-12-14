<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    // Laravel's default testing helper trims URL slashes. Preserve the real
    // request path so canonical redirects are tested without altering URLs.
    protected function prepareUrlForRequest($uri)
    {
        return str_starts_with((string) $uri, '/')
            ? rtrim($this->app['url']->to('/'), '/').$uri
            : parent::prepareUrlForRequest($uri);
    }
}
