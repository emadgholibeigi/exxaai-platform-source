@php echo '<'.'?xml version="1.0" encoding="UTF-8"?'.'>'; @endphp
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
@foreach($urls as $item)
<url><loc>{{ $item['url'] }}</loc>@if($item['lastmod'])<lastmod>{{ $item['lastmod'] }}</lastmod>@endif
@foreach(['fa','en'] as $lang)<xhtml:link rel="alternate" hreflang="{{ $lang }}" href="{{ $base }}/{{ $lang }}/@if($item['slug'])projects/{{ $item['slug'] }}/@endif"/>@endforeach
<xhtml:link rel="alternate" hreflang="x-default" href="{{ $base }}/en/@if($item['slug'])projects/{{ $item['slug'] }}/@endif"/>
</url>
@endforeach
</urlset>
