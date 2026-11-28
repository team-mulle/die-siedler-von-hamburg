#!/usr/bin/env python3
# Streaming-Parser für große PSB/PSD-Dateien: liest Ebenenstruktur ohne Pixel in den Speicher zu laden.
# Nutzung: psbscan.py FILE list  -> JSON mit Ebenen (Name, Bounds, Gruppe, Kanäle, Offsets)
import struct, sys, json, os

def rd(f, n):
    b = f.read(n)
    if len(b) != n: raise EOFError
    return b

def u8(f): return rd(f,1)[0]
def u16(f): return struct.unpack('>H', rd(f,2))[0]
def i16(f): return struct.unpack('>h', rd(f,2))[0]
def u32(f): return struct.unpack('>I', rd(f,4))[0]
def i32(f): return struct.unpack('>i', rd(f,4))[0]
def u64(f): return struct.unpack('>Q', rd(f,8))[0]

LONG_KEYS = {b'LMsk', b'Lr16', b'Lr32', b'Layr', b'Mt16', b'Mt32', b'Mtrn', b'Alph', b'FMsk', b'lnk2', b'FEid', b'FXid', b'PxSD', b'lnkE', b'lnk3'}

def scan(path):
    f = open(path, 'rb')
    assert rd(f,4) == b'8BPS'
    ver = u16(f); psb = ver == 2
    rd(f,6)
    ch = u16(f); h = u32(f); w = u32(f); depth = u16(f); mode = u16(f)
    L = u64 if psb else u32
    cm = u32(f); f.seek(cm, 1)
    ir = u32(f); ir_off = f.tell(); f.seek(ir, 1)
    lmi_len = L(f); lmi_start = f.tell()
    li_len = L(f); li_start = f.tell()
    count = i16(f); count = abs(count)
    layers = []
    for k in range(count):
        t, l, b, r = i32(f), i32(f), i32(f), i32(f)
        nch = u16(f)
        chans = [(i16(f), L(f)) for _ in range(nch)]
        assert rd(f,4) == b'8BIM'
        blend = rd(f,4).decode('latin1'); op = u8(f); clip = u8(f); flags = u8(f); u8(f)
        extra = u32(f); ex_end = f.tell() + extra
        mlen = u32(f); f.seek(mlen, 1)
        blen = u32(f); f.seek(blen, 1)
        nl = u8(f); name = rd(f, nl).decode('mac_roman', 'replace'); pad = (4 - (nl + 1) % 4) % 4; f.seek(pad, 1)
        info = {}
        while f.tell() < ex_end - 11:
            sig = rd(f,4)
            if sig not in (b'8BIM', b'8B64'): break
            key = rd(f,4)
            ln = u64(f) if (psb and key in LONG_KEYS) else u32(f)
            st = f.tell()
            if key == b'luni':
                n = u32(f); name = rd(f, n*2).decode('utf-16-be', 'replace').rstrip('\x00')
            elif key in (b'lsct', b'lsdk'):
                info['section'] = u32(f)
            elif key == b'lyid':
                info['id'] = u32(f)
            elif key == b'TySh':
                info['text'] = True
            elif key in (b'SoLd', b'PlLd', b'SoLE'):
                info['smart'] = True
            elif key in (b'lfx2', b'lrFX', b'lmfx'):
                info['fx'] = True
            elif key in (b'SoCo', b'GdFl', b'PtFl'):
                info['fill'] = key.decode()
            info.setdefault('keys', []).append(key.decode('latin1'))
            f.seek(st + ln)
            # Padding auf gerade Länge (manche Writer nutzen 4)
        f.seek(ex_end)
        layers.append(dict(i=k, name=name, top=t, left=l, bottom=b, right=r, blend=blend, opacity=op,
                           clip=clip, hidden=bool(flags & 2), chans=chans, **{k2: v for k2, v in info.items()}))
    # Offsets der Kanaldaten
    off = f.tell()
    for ly in layers:
        ly['data'] = off
        off += sum(c[1] for c in ly['chans'])
    merged = lmi_start + lmi_len
    return dict(psb=psb, width=w, height=h, channels=ch, depth=depth, mode=mode, merged_offset=merged,
                layers=layers, filesize=os.path.getsize(path))

if __name__ == '__main__':
    d = scan(sys.argv[1])
    # Gruppenpfade (Ebenen stehen von unten nach oben; lsct 3 = Gruppenende-Marker unten, 1/2 = Gruppenkopf)
    stack = []
    for ly in reversed(d['layers']):
        s = ly.get('section', 0)
        if s in (1, 2):
            ly['path'] = '/'.join(stack); stack.append(ly['name']); ly['group'] = True
        elif s == 3:
            if stack: stack.pop()
            ly['marker'] = True
        else:
            ly['path'] = '/'.join(stack)
    json.dump(d, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    print(d['width'], d['height'], d['depth'], d['mode'], len(d['layers']))
    for ly in reversed(d['layers']):
        if ly.get('marker'): continue
        flags = ''.join(x for x, c in (('G', ly.get('group')), ('T', ly.get('text')), ('S', ly.get('smart')), ('H', ly['hidden']), ('F', ly.get('fx'))) if c)
        print(f"{ly['i']:4d} {flags:4s} {ly.get('path','')}/{ly['name']}  [{ly['left']},{ly['top']} {ly['right']-ly['left']}x{ly['bottom']-ly['top']}]")
