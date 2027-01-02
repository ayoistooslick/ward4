shader_type canvas_item;
// Gentle "resting" look for a patient who has died: soft desaturation and a
// cool blue tint. No harsh or graphic treatment.
uniform float amount = 0.0;

void fragment() {
	vec4 c = texture(TEXTURE, UV) * COLOR;
	float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
	vec3 cool = vec3(l) * vec3(0.86, 0.90, 1.02);
	c.rgb = mix(c.rgb, cool, clamp(amount, 0.0, 1.0));
	COLOR = c;
}
