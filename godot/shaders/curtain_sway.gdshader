shader_type canvas_item;
// Very gentle sway for the ward curtains; stronger near the hem.
uniform float sway = 2.2;
uniform float speed = 0.55;

void vertex() {
	float weight = smoothstep(0.02, 0.26, UV.y);
	float offset = sin(TIME * speed + UV.x * 9.0 + UV.y * 3.0) * sway * weight;
	VERTEX.x += offset;
}
