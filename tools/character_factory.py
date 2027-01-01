#!/usr/bin/env python3
"""Build original Ward 4 character atlases from deterministic vector artwork."""
from pathlib import Path
import json, math, random
import cairosvg
from PIL import Image, ImageDraw

OUT = Path("public/assets/characters")
W, H = 256, 320
PATIENTS = [
    ("paul","Paul",47,"male","#a96f50","#33231f","#4e83a7","quiet"),
    ("ivan","Ivan",19,"male","#c98e68","#30251f","#4f8ab0","snake"),
    ("sophie","Sophie",33,"female","#d9a17c","#4a2e25","#9c719f","distressed"),
    ("derek","Derek",26,"male","#9c684b","#241e1b","#5486a7","cough"),
    ("ellen","Ellen",54,"female","#d8aa8c","#8b8178","#6087a6","quiet"),
    ("noah","Noah",16,"male","#c68d6c","#3c2a24","#5284a4","swelling"),
    ("claire","Claire",28,"female","#e2b293","#6a4533","#8c729b","distressed"),
    ("marcus","Marcus",41,"male","#81543f","#201b19","#527f9d","quiet"),
    ("grace","Grace",62,"female","#d1a18b","#aaa09a","#6484a1","quiet"),
    ("leo","Leo",23,"male","#bd805f","#33241f","#4e86a9","distressed"),
    ("amara","Amara",35,"female","#8b5944","#201a18","#8c729e","quiet"),
    ("ben","Ben",30,"male","#d6a17d","#4b342b","#557e9e","distressed"),
]
def esc(s): return s.replace("&","&amp;").replace("<","&lt;")
def svg_character(name, gender, skin, hair, gown, pose, variant):
    female = gender == "female"
    # One shared illustration language: dark ink contour, warm skin, soft gradients and restrained highlights.
    shift = {"idle":0,"walk":1,"arrive":2,"treat":3,"distressed":1,"treated":2}[pose]
    arm = {
      "idle": '<path d="M91 151 Q75 166 83 191 L94 205" />',
      "walk": '<path d="M91 151 Q68 166 77 187 L92 198" />',
      "arrive": '<path d="M91 151 Q76 169 88 191 L101 199" />',
      "treat": '<path d="M91 151 Q70 165 65 186 L89 198" />',
      "distressed": '<path d="M91 151 Q72 163 80 185 L96 194" />',
      "treated": '<path d="M91 151 Q75 165 84 186 L97 196" />'
    }[pose]
    other = {
      "idle": '<path d="M165 151 Q183 161 177 184 L164 194" />',
      "walk": '<path d="M165 151 Q187 161 181 181 L166 195" />',
      "arrive": '<path d="M165 151 Q183 162 173 185 L159 196" />',
      "treat": '<path d="M165 151 Q187 159 190 180 L174 194" />',
      "distressed": '<path d="M165 151 Q184 162 179 181 L164 193" />',
      "treated": '<path d="M165 151 Q185 161 179 181 L164 193" />'
    }[pose]
    leg_shift = 8 if pose == "walk" else (-3 if pose == "arrive" else 0)
    hair_shape = ('<path d="M91 90 Q84 42 128 38 Q174 37 171 91 L166 111 Q155 88 145 83 Q119 97 96 86 L91 111Z" fill="%s"/>' % hair) if female else ('<path d="M91 88 Q91 42 128 39 Q168 39 170 88 L157 75 Q127 68 101 82Z" fill="%s"/>' % hair)
    extra = ""
    if variant == "swelling": extra = '<ellipse cx="91" cy="111" rx="9" ry="13" fill="#d77f78" opacity=".65"/><ellipse cx="165" cy="111" rx="9" ry="13" fill="#d77f78" opacity=".65"/>'
    if variant == "snake": extra = '<path d="M176 227 Q202 216 195 199 Q190 187 205 182 Q218 177 211 165" fill="none" stroke="#4c7651" stroke-width="8" stroke-linecap="round"/><path d="M207 164 l12 -4 -5 12Z" fill="#4c7651"/>'
    if variant == "cough": extra = '<path d="M184 100 q18 -10 26 3 q-10 2 -13 12 q-5 -8 -13 -5Z" fill="#9bb8c9" opacity=".7"/>'
    if variant == "quiet": extra = '<path d="M116 126 Q128 130 140 126" fill="none" stroke="#8d514c" stroke-width="2.5"/>'
    if pose == "distressed": extra += '<path d="M111 126 Q128 115 145 126" fill="none" stroke="#8d514c" stroke-width="3"/>'
    if pose == "treated": extra += '<circle cx="128" cy="58" r="20" fill="#fff" opacity=".0"/><path d="M188 43 l7 10 13 -2 -8 10 3 13 -12 -7 -11 7 3 -13 -8 -10 13 2Z" fill="#b8f36b" stroke="#263b2e" stroke-width="2"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 256 320">
<defs>
 <linearGradient id="coat" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".62" stop-color="#e8edf0"/><stop offset="1" stop-color="#bdcbd2"/></linearGradient>
 <linearGradient id="skin" x2=".2" y2="1"><stop stop-color="{skin}"/><stop offset="1" stop-color="#754b3e"/></linearGradient>
 <linearGradient id="cloth" x2="0" y2="1"><stop stop-color="{gown}"/><stop offset="1" stop-color="#354e68"/></linearGradient>
</defs>
<ellipse cx="128" cy="296" rx="76" ry="12" fill="#344b5a" opacity=".18"/>
<!-- shoes and legs -->
<path d="M108 247 L104 {280+leg_shift} Q95 {288+leg_shift} 83 {291+leg_shift} Q79 {300+leg_shift} 109 {300+leg_shift} L126 291 L128 250Z" fill="#34404a" stroke="#26323a" stroke-width="4"/>
<path d="M145 247 L151 {280-leg_shift} Q160 {288-leg_shift} 172 {291-leg_shift} Q176 {300-leg_shift} 146 {300-leg_shift} L130 291 L128 250Z" fill="#34404a" stroke="#26323a" stroke-width="4"/>
<path d="M81 294 q16 -5 31 2 l-1 9 -32 0Z M145 296 q17 -8 31 0 l2 9 -33 0Z" fill="#e8e7df" stroke="#26323a" stroke-width="3"/>
<!-- torso -->
<path d="M91 143 Q128 126 165 143 L179 238 Q128 263 77 238Z" fill="url(#cloth)" stroke="#26323a" stroke-width="5"/>
<path d="M105 146 L128 165 L151 146 L158 237 L98 237Z" fill="#e9f1f3" stroke="#26323a" stroke-width="3"/>
<!-- neck and head -->
<path d="M115 123 L115 146 Q128 158 141 146 L141 123Z" fill="url(#skin)" stroke="#26323a" stroke-width="3"/>
<ellipse cx="128" cy="91" rx="39" ry="48" fill="url(#skin)" stroke="#26323a" stroke-width="4"/>
{hair_shape}
<path d="M91 91 Q83 113 94 130 M165 91 Q174 111 163 130" fill="none" stroke="{hair}" stroke-width="9" stroke-linecap="round"/>
<!-- face -->
<ellipse cx="113" cy="96" rx="5" ry="7" fill="#fff"/><ellipse cx="145" cy="96" rx="5" ry="7" fill="#fff"/>
<circle cx="114" cy="97" r="2.8" fill="#334d68"/><circle cx="145" cy="97" r="2.8" fill="#334d68"/>
<path d="M106 84 q8 -5 15 0 M138 84 q8 -5 15 0" fill="none" stroke="#34251f" stroke-width="3" stroke-linecap="round"/>
<path d="M127 101 l-3 12 7 1" fill="none" stroke="#74493e" stroke-width="2.5" stroke-linecap="round"/>
<path d="M117 122 Q128 128 139 121" fill="none" stroke="#7c3e3d" stroke-width="2.5" stroke-linecap="round"/>
{extra}
<!-- arms and hands -->
<g fill="none" stroke="#26323a" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">{arm}{other}</g>
<g fill="{skin}" stroke="#26323a" stroke-width="3"><circle cx="92" cy="201" r="10"/><circle cx="165" cy="194" r="10"/></g>
<!-- fabric folds and highlights -->
<path d="M105 169 l-9 52 M151 169 l9 52 M118 177 l-4 45" stroke="#fff" stroke-width="3" opacity=".38" fill="none"/>
</svg>'''
def nurse_svg(pose):
    # Nurse is deliberately the same silhouette in every frame.
    s = svg_character("nurse","female","#d9a17e","#75452f","#c53d82",pose,"nurse")
    s=s.replace('<path d="M91 143', '<path d="M91 143')
    # Clipboard and signature magenta collar; keep them in the nurse's identity across all poses.
    return s.replace('</svg>','<path d="M77 165 L96 162 L102 205 L83 208Z" fill="#a77b51" stroke="#26323a" stroke-width="3"/><path d="M82 170 L91 168 L96 198 L87 200Z" fill="#f4eee0"/><path d="M117 145 L128 161 L139 145" fill="#c53d82" stroke="#26323a" stroke-width="2"/></svg>')
def make_frames(kind, gender, skin, hair, gown, variant):
    poses = ["idle","walk","arrive","treat"] if kind=="nurse" else ["idle","distressed","treated"]
    frames=[]
    for p in poses:
        svg = nurse_svg(p) if kind=="nurse" else svg_character(kind,gender,skin,hair,gown,p,variant)
        png = cairosvg.svg2png(bytestring=svg.encode(),output_width=W,output_height=H)
        import io
        frames.append(Image.open(io.BytesIO(png)).convert("RGBA"))
    return poses,frames
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    entries=[]
    cast=[("nurse","Nurse","female","#d9a17e","#75452f","#c53d82","nurse")]
    for slug,name,age,gender,skin,hair,gown,variant in PATIENTS:
        cast.append((slug,name,gender,skin,hair,gown,variant))
    for row in cast:
        if row[0]=="nurse":
            slug,name,gender,skin,hair,gown,variant=row
            kind="nurse"
        else:
            slug,name,gender,skin,hair,gown,variant=row
            kind="patient"
        poses,frames=make_frames(kind,gender,skin,hair,gown,variant)
        atlas=Image.new("RGBA",(W*len(frames),H),(0,0,0,0))
        for i,frame in enumerate(frames): atlas.alpha_composite(frame,(i*W,0))
        folder=OUT/slug
        folder.mkdir(parents=True,exist_ok=True)
        atlas.save(folder/"atlas.png",optimize=True)
        meta={"name":name,"type":kind,"frameWidth":W,"frameHeight":H,"frames":{p:{"x":i*W,"y":0,"width":W,"height":H,"durationMs":260 if p in ("idle","distressed") else 180} for i,p in enumerate(poses)},"texture":"atlas.png"}
        (folder/"animations.json").write_text(json.dumps(meta,indent=2)+"\n")
        entries.append({"id":slug,"name":name,"type":kind,"path":f"public/assets/characters/{slug}/","atlas":"atlas.png","animations":"animations.json","states":poses})
    (OUT/"manifest.json").write_text(json.dumps({"schemaVersion":1,"artDirection":"original outlined, softly shaded 2D cartoon","characters":entries},indent=2)+"\n")
    # Contact sheet makes the complete cast easy to inspect without opening 13 files.
    thumbs=[]
    for entry in entries:
        im=Image.open(OUT/entry["id"]/"atlas.png").convert("RGBA")
        im=im.crop((0,0,W,H)).resize((128,160))
        thumbs.append((entry["name"],im))
    sheet=Image.new("RGB",(4*170,4*205),(239,241,240))
    draw=ImageDraw.Draw(sheet)
    for i,(name,im) in enumerate(thumbs):
        x=(i%4)*170+21; y=(i//4)*205+8
        sheet.paste(im,(x,y),im)
        draw.text((x,y+164),name,fill=(35,44,50))
    sheet.save(OUT/"contact-sheet.png",quality=92)
    print(f"Generated {len(entries)} characters, {sum(len(e['states']) for e in entries)} animation states.")
if __name__=="__main__": main()
