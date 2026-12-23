"""Materials from plain image files."""
from lib import *

def img(path, data=False):
    i = bpy.data.images.load(path, check_existing=True)
    if data: i.colorspace_settings.name = 'Non-Color'
    return i

def material(name, color, normal=None, rough=0.85, orm=None, alpha=False, two_sided=False, nstrength=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(color); L(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0; b.inputs['Specular IOR Level'].default_value = .5
    if alpha:       # alpha test, exported as MASK
        r = nt.nodes.new('ShaderNodeMath'); r.operation = 'GREATER_THAN'; r.inputs[1].default_value = .42; L(t.outputs[1], r.inputs[0]); L(r.outputs[0], b.inputs['Alpha'])
    if normal:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(normal, True); k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = nstrength; L(n.outputs[0], k.inputs[1]); L(k.outputs[0], b.inputs['Normal'])
    if orm:
        o = nt.nodes.new('ShaderNodeTexImage'); o.image = img(orm, True); s = nt.nodes.new('ShaderNodeSeparateColor'); L(o.outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness'])
    m.use_backface_culling = not two_sided
    return m
