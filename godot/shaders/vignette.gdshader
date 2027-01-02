shader_type canvas_item;
// Soft warm vignette over the ward to focus the eye on the beds.
uniform float strength = 0.22;
uniform vec4 tint : source_color = vec4(0.20, 0.13, 0.24, 1.0);

void fragment() {
	vec2 uv = UV - vec2(0.5);
	float d = smoothstep(0.35, 0.82, length(uv * vec2(1.05, 1.15)));
	COLOR = vec4(tint.rgb, d * strength);
}
