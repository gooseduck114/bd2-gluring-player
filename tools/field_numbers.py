"""Print protobuf *FieldNumber constants of design-table classes in Assembly-CSharp.dll as JSON (read-only, dnfile).

Usage: python3 -I tools/field_numbers.py <Assembly-CSharp.dll> [TypeName ...] > tools/out/field-numbers.json
Glulink*Table and SpineInteraction*Table are always included. Takes about two minutes on the 56 MB assembly.
"""
import dnfile,sys,json
pe=dnfile.dnPE(sys.argv[1]); md=pe.net.mdtables
R=md.TypeDef.rows; F=md.Field.rows
want=set(sys.argv[2:]) if len(sys.argv)>2 else None
own={}
for ti,t in enumerate(R):
    nm=str(t.TypeName)
    if want is not None and nm not in want and not ((nm.startswith('Glulink') or nm.startswith('SpineInteraction')) and nm.endswith('Table')): continue
    fl=t.struct.FieldList_Index; nf=R[ti+1].struct.FieldList_Index if ti+1<len(R) else len(F)+1
    for k in range(fl,nf): own[k]=nm
out={}
for c in md.Constant.rows:
    p=c.struct.Parent_CodedIndex
    tag=p&3; ix=p>>2
    if tag==0 and ix in own:
        n=str(F[ix-1].Name)
        if n.endswith('FieldNumber'):
            out.setdefault(own[ix],{})[int.from_bytes(bytes(c.Value.value if hasattr(c.Value,"value") else c.Value),'little')]=n[:-11]
print(json.dumps(out,indent=1,sort_keys=True))
