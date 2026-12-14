import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_release import prepare_game_catalog


class GameCatalogTests(unittest.TestCase):
    def test_release_catalog_includes_only_direct_game_folders_and_public_icons(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            stage = root / 'stage'
            catalog_path = stage / 'resources/content/games.json'
            catalog_path.parent.mkdir(parents=True)
            (stage / 'public/static').mkdir(parents=True)
            catalog_path.write_text(json.dumps([{
                'folder': 'rango',
                'slug': 'rango',
                'title_fa': 'رنگو',
                'title_en': 'Rango',
                'image': '',
            }]))
            games_root = root / 'Exxa games'
            icon = games_root / 'rango/assets/store/rango-icon-512.png'
            icon.parent.mkdir(parents=True)
            icon.write_bytes(b'public-icon')
            (games_root / 'new game').mkdir(parents=True)
            (games_root / 'new game/private-source.txt').write_text('must not ship')
            (games_root / 'rango/nested').mkdir()
            (games_root / '.hidden').mkdir()

            prepare_game_catalog(stage, games_root)

            catalog = json.loads(catalog_path.read_text())
            self.assertEqual(['new game', 'rango'], [game['folder'] for game in catalog])
            self.assertEqual('images/games/rango.png', catalog[1]['image'])
            self.assertEqual('new-game', catalog[0]['slug'])
            self.assertIn('EXXA GAMES', catalog[0]['description_en'])
            self.assertEqual(b'public-icon', (stage / 'public/static/images/games/rango.png').read_bytes())
            self.assertFalse((stage / 'public/static/private-source.txt').exists())


if __name__ == '__main__':
    unittest.main()
