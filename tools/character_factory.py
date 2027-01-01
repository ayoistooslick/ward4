#!/usr/bin/env python3
"""Generate Ward 4's illustrated character atlases.

The art is authored as layered SVG, then rasterised at 2x resolution. Each
character has a designed silhouette, hair treatment, palette and expression.
The generated atlases are intentionally state-based; they are not advertised
as hand-drawn frame-by-frame animation.
"""
from pathlib import Path
import io, json, math
import cairosvg
from PIL import Image, ImageDraw

OUT = Path("public/assets/characters")
W, H = 512, 640
INK = "#292936"
SKIN_SHADOW = "#805548"

CAST = [
    dict(id="nurse", name="Nurse", type="nurse", gender="f", skin="#E7AD89", hair="#743D2D", gown="#C93C83", hair_style="bob", age="adult", expression="warm", states=["idle","walk","arrive","treat"]),
    dict(id="paul", name="Paul", type="patient", gender="m", skin="#A96E51", hair="#29201E", gown="#528CB4", hair_style="short", age="middle", expression="quiet", states=["idle","distressed","treated"], detail="chest"),
    dict(id="ivan", name="Ivan", type="patient", gender="m", skin="#C88B69", hair="#302521", gown="#568DB6", hair_style="crop", age="young", expression="startled", states=["idle","distressed","treated"], detail="snake"),
    dict(id="sophie", name="Sophie", type="patient", gender="f", skin="#D9A17F", hair="#4B2E28", gown="#A477A1", hair_style="long", age="adult", expression="pain", states=["idle","distressed","treated"], detail="pain"),
    dict(id="derek", name="Derek", type="patient", gender="m", skin="#9B674D", hair="#241E1D", gown="#5687A8", hair_style="short", age="young", expression="cough", states=["idle","distressed","treated"], detail="cough"),
    dict(id="ellen", name="Ellen", type="patient", gender="f", skin="#D7AA8D", hair="#A7A19B", gown="#6388A8", hair_style="silver", age="older", expression="subdued", states=["idle","distressed","treated"], detail="stroke"),
    dict(id="noah", name="Noah", type="patient", gender="m", skin="#C68D6B", hair="#35251F", gown="#5287AA", hair_style="curl", age="teen", expression="afraid", states=["idle","distressed","treated"], detail="swelling"),
    dict(id="claire", name="Claire", type="patient", gender="f", skin="#E2B394", hair="#704A38", gown="#9677A4", hair_style="bun", age="adult", expression="panic", states=["idle","distressed","treated"], detail="panic"),
    dict(id="marcus", name="Marcus", type="patient", gender="m", skin="#80513D", hair="#211B1A", gown="#527F9F", hair_style="close", age="middle", expression="unwell", states=["idle","distressed","treated"], detail="stomach"),
    dict(id="grace", name="Grace", type="patient", gender="f", skin="#D0A08B", hair="#B2AAA6", gown="#6887A3", hair_style="silver", age="older", expression="quiet", states=["idle","distressed","treated"], detail="head"),
    dict(id="leo", name="Leo", type="patient", gender="m", skin="#BC805F", hair="#33241F", gown="#4F86AA", hair_style="curl", age="young", expression="breathless", states=["idle","distressed","treated"], detail="breath"),
    dict(id="amara", name="Amara", type="patient", gender="f", skin="#8C5945", hair="#211A19", gown="#9878A3", hair_style="natural", age="adult", expression="dizzy", states=["idle","distressed","treated"], detail="dizzy"),
    dict(id="ben", name="Ben", type="patient", gender="m", skin="#D5A17E", hair="#4A332B", gown="#5683A4", hair_style="side", age="adult", expression="wince", states=["idle","distressed","treated"], detail="arm"),
]

def hair_svg(style, color):
    paths = {
      "bob": f'<path d="M169 177 Q156 82 251 76 Q349 71 342 179 L337 258 Q320 279 305 243 L298 167 Q252 196 190 164 L184 257 Q160 277 151 246Z" fill="{color}" stroke="{INK}" stroke-width="9"/>',
      "long": f'<path d="M164 177 Q160 75 255 76 Q352 77 348 181 L362 350 Q340 380 322 342 L320 174 Q254 196 190 166 L188 342 Q163 370 148 341Z" fill="{color}" stroke="{INK}" stroke-width="9"/>',
      "silver": f'<path d="M160 182 Q160 77 255 74 Q352 78 350 183 L344 257 Q325 282 310 249 L302 165 Q251 195 193 165 L186 251 Q162 274 150 245Z" fill="{color}" stroke="{INK}" stroke-width="10"/><path d="M183 124 Q214 83 251 98 M280 91 Q325 105 331 145" fill="none" stroke="#E3DEDA" stroke-width="10" opacity=".65"/>',
      "bun": f'<circle cx="319" cy="105" r="48" fill="{color}" stroke="{INK}" stroke-width="9"/><path d="M164 179 Q160 78 254 77 Q349 78 345 180 L333 246 Q313 265 305 228 L297 167 Q251 191 190 165 L185 243 Q163 264 150 237Z" fill="{color}" stroke="{INK}" stroke-width="9"/>',
      "natural": f'<path d="M156 185 Q144 82 253 71 Q366 75 354 189 L344 257 Q326 278 306 240 L298 168 Q251 194 190 165 L184 252 Q162 275 147 243Z" fill="{color}" stroke="{INK}" stroke-width="10"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="18" fill="{color}" stroke="{INK}" stroke-width="6"/>' for x,y in [(174,105),(204,79),(238,71),(274,75),(308,89),(337,118)]),
      "curl": f'<path d="M164 178 Q154 76 254 74 Q355 77 346 182 L333 237 Q316 254 304 222 L298 166 Q251 192 190 164 L184 230 Q164 253 150 226Z" fill="{color}" stroke="{INK}" stroke-width="9"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="18" fill="{color}" stroke="{INK}" stroke-width="6"/>' for x,y in [(178,112),(207,83),(240,72),(276,76),(311,91),(337,122)]),
      "crop": f'<path d="M164 176 Q163 79 254 77 Q347 79 345 177 L322 156 Q255 133 187 158Z" fill="{color}" stroke="{INK}" stroke-width="9"/>',
      "close": f'<path d="M168 175 Q166 91 254 82 Q340 88 342 174 L319 151 Q255 133 190 154Z" fill="{color}" stroke="{INK}" stroke-width="9"/>',
      "side": f'<path d="M163 177 Q159 78 254 76 Q353 78 346 179 L331 250 Q312 267 304 229 L298 165 Q246 188 185 159Z" fill="{color}" stroke="{INK}" stroke-width="9"/>'
    }
    return paths[style]

def face_expression(kind, state):
    if kind == "nurse":
        mouth = '<path d="M225 247 Q255 269 286 245" fill="none" stroke="#8E4B4A" stroke-width="7" stroke-linecap="round"/>'
        brows = '<path d="M190 187 Q211 174 230 185 M276 185 Q296 174 316 187" fill="none" stroke="#4C302B" stroke-width="7" stroke-linecap="round"/>'
    else:
        expressions = {
          "warm": ('<path d="M220 247 Q255 269 286 245"', '<path d="M190 187 Q211 174 230 185 M276 185 Q296 174 316 187"'),
          "quiet": ('<path d="M220 250 Q254 254 286 249"','<path d="M190 184 Q211 178 229 185 M278 185 Q298 178 316 185"'),
          "startled": ('<ellipse cx="254" cy="253" rx="13" ry="17"','<path d="M188 177 Q209 163 229 178 M278 178 Q300 163 320 177"'),
          "pain": ('<path d="M215 252 Q252 225 290 252"','<path d="M188 190 L228 180 M278 180 L318 190"'),
          "cough": ('<ellipse cx="254" cy="254" rx="15" ry="19"','<path d="M188 184 Q210 171 230 185 M278 185 Q299 171 320 184"'),
          "subdued": ('<path d="M220 253 Q253 240 287 253"','<path d="M188 192 Q208 185 229 191 M279 191 Q300 185 319 192"'),
          "afraid": ('<ellipse cx="254" cy="254" rx="16" ry="19"','<path d="M187 179 Q208 162 230 178 M278 178 Q301 162 321 179"'),
          "panic": ('<ellipse cx="254" cy="253" rx="17" ry="21"','<path d="M187 180 Q209 166 229 181 M279 181 Q300 166 321 180"'),
          "unwell": ('<path d="M216 253 Q253 239 290 253"','<path d="M189 189 Q209 181 229 188 M279 188 Q300 181 319 189"'),
          "quiet": ('<path d="M220 250 Q254 254 286 249"','<path d="M190 184 Q211 178 229 185 M278 185 Q298 178 316 185"'),
          "breathless": ('<ellipse cx="254" cy="253" rx="16" ry="20"','<path d="M187 179 Q209 164 230 180 M279 180 Q301 164 321 179"'),
          "dizzy": ('<path d="M220 251 Q254 243 287 251"','<path d="M188 187 Q208 178 229 187 M279 187 Q300 178 320 187"'),
          "wince": ('<path d="M216 251 Q252 231 289 251"','<path d="M188 190 L229 178 M279 178 L319 190"')
        }
        mouth,brows=expressions[kind]
        if state=="distressed" and kind not in ("pain","cough","panic","breathless","wince","afraid"):
            mouth='<path d="M218 253 Q253 229 289 253"'
    return f'<g fill="none" stroke="#553A35" stroke-width="7" stroke-linecap="round">{brows}/>{mouth}/></g>'

def make_svg(c, state):
    nurse = c["type"]=="nurse"
    shift = {"idle":0,"walk":1,"arrive":2,"treat":3,"distressed":1,"treated":2}[state]
    gown = c["gown"]
    skin = c["skin"]
    hair = c["hair"]
    female = c["gender"]=="f"
    # Distinct action silhouettes are subtle and preserve identity.
    lean = 0 if state=="idle" else (10 if state in ("walk","distressed") else -4 if state=="treat" else 0)
    arm_pose = {
      "idle": '<path d="M174 326 Q130 349 147 411 L170 445" /><path d="M337 326 Q382 344 369 405 L342 438"/>',
      "walk": '<path d="M174 326 Q128 349 147 408 L182 435" /><path d="M337 326 Q387 340 369 399 L337 432"/>',
      "arrive": '<path d="M174 326 Q133 350 155 409 L188 435" /><path d="M337 326 Q381 346 365 407 L335 438"/>',
      "treat": '<path d="M174 326 Q124 352 143 405 L183 432" /><path d="M337 326 Q392 352 402 400 L374 429"/>',
      "distressed": '<path d="M174 326 Q128 346 147 408 L176 440" /><path d="M337 326 Q384 347 369 405 L342 438"/>',
      "treated": '<path d="M174 326 Q132 348 151 408 L176 438" /><path d="M337 326 Q382 346 367 404 L340 438"/>'
    }[state]
    if nurse:
        arm_pose = '<path d="M174 326 Q130 348 144 405 L163 433" /><path d="M337 326 Q386 346 373 405 L348 430"/>'
    # patient gown hem and nurse coat are separate silhouettes
    torso = (f'<path d="M174 310 Q255 282 337 310 L365 522 Q254 555 146 522Z" fill="{gown}" stroke="{INK}" stroke-width="12"/>' if not nurse else
             f'<path d="M174 309 Q255 282 337 309 L370 528 Q255 558 142 528Z" fill="#F5F3ED" stroke="{INK}" stroke-width="12"/><path d="M220 315 L255 349 L290 315 L312 535 L198 535Z" fill="#D7DCE0" stroke="{INK}" stroke-width="7"/><path d="M215 310 L255 352 L295 310 L281 382 L255 401 L229 382Z" fill="#C93C83" stroke="{INK}" stroke-width="7"/>')
    neck = f'<path d="M225 277 L225 320 Q255 344 285 320 L285 277Z" fill="{skin}" stroke="{INK}" stroke-width="8"/>'
    # face and hair are drawn in layered order for a painted, dimensional look
    eyes = '<ellipse cx="214" cy="215" rx="13" ry="17" fill="#FFFDF8"/><ellipse cx="296" cy="215" rx="13" ry="17" fill="#FFFDF8"/>' + ('<circle cx="216" cy="216" r="7" fill="#4D8FB9"/><circle cx="298" cy="216" r="7" fill="#4D8FB9"/>' if nurse else '<circle cx="216" cy="216" r="7" fill="#443A36"/><circle cx="298" cy="216" r="7" fill="#443A36"/>')
    cheeks = '<ellipse cx="194" cy="242" rx="15" ry="8" fill="#D97D75" opacity=".35"/><ellipse cx="316" cy="242" rx="15" ry="8" fill="#D97D75" opacity=".35"/>'
    extras = ""
    if c.get("detail")=="snake":
        extras='<path d="M370 470 Q420 454 414 416 Q408 388 440 379 Q466 371 452 344" fill="none" stroke="#507B4D" stroke-width="18" stroke-linecap="round"/><path d="M447 341 L467 335 L458 355Z" fill="#507B4D" stroke="'+INK+'" stroke-width="5"/>'
    elif c.get("detail")=="cough":
        extras='<path d="M365 218 Q405 198 427 220 Q407 227 402 250 Q385 231 365 238Z" fill="#B6D5E3" stroke="'+INK+'" stroke-width="5"/>'
    elif c.get("detail")=="swelling":
        extras='<ellipse cx="176" cy="244" rx="18" ry="25" fill="#E18D8A" opacity=".38"/><ellipse cx="334" cy="244" rx="18" ry="25" fill="#E18D8A" opacity=".38"/>'
    elif c.get("detail")=="chest":
        extras='<path d="M235 368 Q255 350 278 368" fill="none" stroke="#3B6582" stroke-width="8" opacity=".55"/>'
    elif c.get("detail")=="arm":
        extras='<path d="M369 358 Q389 383 384 421" fill="none" stroke="#E2B894" stroke-width="18" stroke-linecap="round"/>'
    if state=="treated":
        extras += '<path d="M390 100 L402 125 L429 119 L414 142 L425 166 L400 154 L380 170 L385 143 L365 126 L391 128Z" fill="#B8F36B" stroke="'+INK+'" stroke-width="6"/>'
    hair_shape=hair_svg(c["hair_style"],hair)
    # leg/feet silhouettes; slight gait offsets in walk state
    leg1=8 if state=="walk" else 0
    leg2=-8 if state=="walk" else 0
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 512 640">
<defs>
 <linearGradient id="skinPaint" x1="0" y1="0" x2=".18" y2="1"><stop stop-color="{skin}"/><stop offset=".62" stop-color="{skin}"/><stop offset="1" stop-color="{SKIN_SHADOW}"/></linearGradient>
 <linearGradient id="fabric" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#FFFFFF" stop-opacity=".22"/><stop offset=".48" stop-color="#FFFFFF" stop-opacity=".03"/><stop offset="1" stop-color="#1B344B" stop-opacity=".24"/></linearGradient>
 <radialGradient id="faceLight" cx=".35" cy=".22" r=".9"><stop stop-color="#FFFFFF" stop-opacity=".25"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="256" cy="598" rx="138" ry="22" fill="#283C4B" opacity=".18"/>
<g transform="translate({lean},0)">
<path d="M220 505 L208 {570+leg1} Q186 {583+leg1} 164 {588+leg1} Q155 {606+leg1} 211 {606+leg1} L245 584 L254 510Z" fill="#34414A" stroke="{INK}" stroke-width="11"/>
<path d="M286 505 L299 {570+leg2} Q321 {583+leg2} 344 {588+leg2} Q353 {606+leg2} 298 {606+leg2} L266 584 L256 510Z" fill="#34414A" stroke="{INK}" stroke-width="11"/>
<path d="M160 589 q27 -11 52 2 l-1 18 -57 0Z M299 591 q28 -10 51 1 l4 17 -57 0Z" fill="#E6E8E5" stroke="{INK}" stroke-width="8"/>
{torso}
<path d="M190 343 Q177 421 186 502 M322 343 Q338 421 326 502" fill="none" stroke="#FFFFFF" stroke-width="7" opacity=".23"/>
{neck}
<ellipse cx="255" cy="213" rx="91" ry="111" fill="url(#skinPaint)" stroke="{INK}" stroke-width="12"/>
<ellipse cx="255" cy="213" rx="82" ry="101" fill="url(#faceLight)"/>
{hair_shape}
<path d="M165 211 Q153 260 177 288 M345 211 Q357 260 333 288" fill="none" stroke="{hair}" stroke-width="16" stroke-linecap="round"/>
{eyes}
<path d="M192 187 Q212 177 232 187 M278 187 Q298 177 318 187" fill="none" stroke="#3D2B27" stroke-width="8" stroke-linecap="round"/>
<path d="M255 225 L247 248 Q255 255 266 248" fill="none" stroke="#8A5D4D" stroke-width="6" stroke-linecap="round"/>
{cheeks}
{face_expression(c["expression"],state)}
<g fill="none" stroke="{INK}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round">{arm_pose}</g>
<g fill="url(#skinPaint)" stroke="{INK}" stroke-width="7"><ellipse cx="164" cy="439" rx="20" ry="25"/><ellipse cx="350" cy="434" rx="20" ry="25"/></g>
<path d="M174 310 Q255 282 337 310 L365 522 Q254 555 146 522Z" fill="url(#fabric)" opacity=".8"/>
</g>
{extras}
</svg>'''

def render_character(c):
    frames=[]
    for state in c["states"]:
        svg=make_svg(c,state)
        try:
            raw=cairosvg.svg2png(bytestring=svg.encode(),output_width=W,output_height=H)
        except Exception:
            import xml.etree.ElementTree as ET
            try:
                ET.fromstring(svg)
            except ET.ParseError as error:
                line,column=error.position
                print(f"Invalid SVG for {c['id']} / {state}: line {line+1}, column {column}")
                print(svg.splitlines()[line])
            raise
        frames.append(Image.open(io.BytesIO(raw)).convert("RGBA"))
    atlas=Image.new("RGBA",(W*len(frames),H),(0,0,0,0))
    for i,frame in enumerate(frames):
        atlas.alpha_composite(frame,(i*W,0))
    folder=OUT/c["id"]
    folder.mkdir(parents=True,exist_ok=True)
    atlas.save(folder/"atlas.png",optimize=True)
    meta={
      "name":c["name"],"type":c["type"],"frameWidth":W,"frameHeight":H,
      "artStyle":"outlined painted 2D illustration",
      "frames":{state:{"x":i*W,"y":0,"width":W,"height":H,"durationMs":260 if state in ("idle","distressed") else 180} for i,state in enumerate(c["states"])},
      "texture":"atlas.png"
    }
    (folder/"animations.json").write_text(json.dumps(meta,indent=2)+"\n")

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    for c in CAST:
        render_character(c)
    entries=[{"id":c["id"],"name":c["name"],"type":c["type"],"path":f"public/assets/characters/{c['id']}/","atlas":"atlas.png","animations":"animations.json","states":c["states"]} for c in CAST]
    (OUT/"manifest.json").write_text(json.dumps({"schemaVersion":2,"artDirection":"polished outlined 2D cartoon illustration with layered gradients, soft painted shading and expressive character silhouettes","characters":entries},indent=2)+"\n")
    thumbs=[]
    for c in CAST:
        im=Image.open(OUT/c["id"]/"atlas.png").convert("RGBA").crop((0,0,W,H))
        im.thumbnail((160,200))
        thumbs.append((c["name"],im.copy()))
    sheet=Image.new("RGB",(4*190,4*235),(237,239,238))
    draw=ImageDraw.Draw(sheet)
    for i,(name,im) in enumerate(thumbs):
        x=(i%4)*190+(190-im.width)//2
        y=(i//4)*235+8
        sheet.paste(im,(x,y),im)
        draw.text(((i%4)*190+12,(i//4)*235+211),name,fill=(35,42,49))
    sheet.save(OUT/"contact-sheet.png",optimize=True)
    print(f"Generated {len(CAST)} illustrated characters and {sum(len(c['states']) for c in CAST)} designed state poses.")
if __name__=="__main__":
    main()

