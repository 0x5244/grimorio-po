"""Recria os dois plugins e os guiões do site e do MCP sem recorrer à rede."""
import argparse
import io
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGINS = ROOT / 'plugins'
WEB = ROOT / 'web'
# Ordem original do ficheiro modos.js publicado.
MODES = ('tutor-af2', 'analista-estoico', 'registo-grimorio',
         'socrates-digital', 'explica-python', 'python-em-c')


def pack(entries, *, claude):
    # Datas e permissões fixas para reproduzir os ficheiros distribuídos.
    buffer = io.BytesIO()
    with ZipFile(buffer, 'w') as archive:
        for name, data in sorted(entries.items()):
            stamp = (2026, 12, 16, 2, 0, 12)
            if not claude and name.startswith('skills/'):
                stamp = (2026, 12, 16, 2, 4, 28)
            entry = ZipInfo(name, date_time=stamp)
            entry.create_system = 3
            entry.external_attr = (0o100644 if claude else 0o100664) << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
    return buffer.getvalue()


def outputs():
    if {p.name for p in (PLUGINS / 'skills').iterdir() if p.is_dir()} != set(MODES):
        raise ValueError('Confirma a lista de modos em scripts/build.py.')
    version = json.loads((ROOT / 'package.json').read_bytes())['version']
    icon = (PLUGINS / 'assets/socrates.png').read_bytes()
    chat = {'plugin.json': (PLUGINS / 'plugin.json').read_bytes(), 'assets/socrates.png': icon}
    claude = {'.claude-plugin/plugin.json': (PLUGINS / 'claude.json').read_bytes(),
              'assets/socrates.png': icon}
    for key, data in (('ChatGPT', chat['plugin.json']), ('Claude', claude['.claude-plugin/plugin.json'])):
        manifest = json.loads(data)
        if manifest['name'] != 'grimorio-po' or manifest['version'] != version:
            raise ValueError(f'Identidade ou versão incorreta no manifesto de {key}.')
    scripts = {}
    for slug in MODES:
        path = f'skills/{slug}/SKILL.md'
        doc = (PLUGINS / path).read_bytes()
        meta, text = doc.decode().split('---\n\n# ', 1)
        if f'name: {slug}' not in meta.splitlines():
            raise ValueError(f'Nome incorreto em {path}.')
        title, instructions = text.split('\n\n', 1)
        # A introdução e os créditos de cada plugin pertencem ao pacote.
        # A app e o MCP usam a mesma apresentação breve, própria para o chat.
        body = instructions.split('## Origem')[0].strip().split('\n\n', 1)[1]
        scripts[slug] = (
            f'Assume o papel de «{title}» do Grimório PO nesta conversa. '
            'Responde em português de Portugal. Se eu ainda não tiver dado contexto, '
            'pede-me o essencial para começar.\n\n' + body
        )
        chat[path] = claude[path] = doc
        agent = f'skills/{slug}/agents/openai.yaml'
        chat[agent] = (PLUGINS / agent).read_bytes()

    modes = ('const instrucoes = ' + json.dumps(scripts, indent=2, ensure_ascii=False) + ';\n').encode()
    client = (WEB / 'app.js').read_text(encoding='utf-8')
    public = ROOT / 'mcp/public'
    result = {
        WEB / 'socrates.png': icon,
        public / 'socrates.png': icon,
        public / 'favicon.ico': (WEB / 'favicon.ico').read_bytes(),
        public / 'github.svg': (WEB / 'github.svg').read_bytes(),
        WEB / 'modos.js': modes,
        WEB / '_worker.js': modes + b'\n' + (ROOT / 'scripts/handler.mjs').read_bytes(),
        ROOT / 'mcp/src/modos.mjs': b'export ' + modes,
    }
    for prefix, entries in [('Grimorio-PO-', chat), ('Grimorio-PO-Claude-', claude)]:
        name = f'{prefix}{version}.zip'
        if f'href="{name}"' not in client or f'download="{name}"' not in client:
            raise ValueError(f'Confirma a ligação para {name} em web/app.js.')
        result[WEB / name] = pack(entries, claude=entries is claude)
    return result


def same(path, expected):
    if not path.is_file():
        return False
    if path.suffix != '.zip':
        return path.read_bytes() == expected
    # Aceita diferentes versões de zlib quando os mesmos dados são comprimidos.
    with ZipFile(path) as actual, ZipFile(io.BytesIO(expected)) as reference:
        return actual.namelist() == reference.namelist() and all(
            actual.read(name) == reference.read(name) for name in reference.namelist()
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verifica sem alterar ficheiros.')
    args = parser.parse_args()
    for path, data in outputs().items():
        name = path.relative_to(ROOT)
        if not args.check:
            path.write_bytes(data)
        if not same(path, data):
            raise SystemExit(f'Ficheiro em falta ou desatualizado: {name}')
        print(f'OK  {name}')


if __name__ == '__main__':
    main()
