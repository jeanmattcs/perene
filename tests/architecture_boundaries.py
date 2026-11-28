"""Executable architecture boundary guard; no external tools or dependencies."""
from pathlib import Path
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parents[1]
expected={
    'Perene.Domain':set(),
    'Perene.Application':{'Perene.Domain'},
    'Perene.Infrastructure':{'Perene.Domain','Perene.Application'},
    'Perene.Api':{'Perene.Domain','Perene.Application','Perene.Infrastructure'},
    'Perene.Anchor':{'Perene.Infrastructure'},
}
projects={p.stem:p for p in (root/'src').glob('*/*.csproj')}
assert set(projects)==set(expected),(projects,expected)
for name,project in projects.items():
    tree=ET.parse(project)
    actual={Path(x.attrib['Include']).stem for x in tree.findall('.//ProjectReference')}
    assert actual==expected[name],(name,actual,expected[name])
    if name in ('Perene.Domain','Perene.Application'):
        assert not tree.findall('.//PackageReference'),name
        for file in project.parent.glob('*.cs'):
            source=file.read_text(encoding='utf-8-sig')
            for forbidden in ('using Npgsql','using Microsoft.AspNetCore','using Perene.Infrastructure','using System.Net.Http'):
                assert forbidden not in source,(file,forbidden)
print('PASS project graph: pure Domain/Application, no dependency cycles, adapters depend inward')
api='\n'.join(p.read_text(encoding='utf-8-sig') for p in projects['Perene.Api'].parent.rglob('*.cs') if 'obj' not in p.parts and 'bin' not in p.parts)
assert 'eth_sendTransaction' not in api and 'PERENE_ANCHOR_DB' not in api and 'PERENE_LOCAL_PUBLISHER' not in api
worker=(projects['Perene.Anchor'].parent/'AnchorStore.cs').read_text(encoding='utf-8-sig')
assert 'IAnchorChain rpc' in worker and 'LocalRpc.Proof' not in worker
print('PASS API cannot invoke blockchain publisher; worker uses chain port')
runtime=(root/'db/runtime-role.sql').read_text(encoding='utf-8-sig')
assert 'REVOKE SELECT ON audit_checkpoint,audit_anchor_outbox FROM perene_runtime' in runtime
view=(root/'db/014_anchor_summary.sql').read_text(encoding='utf-8-sig')
assert 'SELECT c.workspace_id,c.seq,c.network,o.status,c.created_at' in view
print('PASS narrow anchor summary projection; sensitive tables revoked from runtime')
