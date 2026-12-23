"""Who is built from what. Colours are sRGB 0-255."""
M15, M10, M09, M05, B02, B04 = 'Male_Adult_15', 'Male_Adult_10', 'Male_Adult_09', 'Male_Adult_05', 'Business_Male_02', 'Business_Male_04'
W01, M07, D01, P01, C01 = 'Wood_Male_01', 'Male_Adult_07', 'Delivery_Male_01', 'Police_Male_01', 'Male_Child_01'
F06, F10, F03, SF2 = 'Female_Adult_06', 'Female_Adult_10', 'Female_Adult_03', 'Sports_Female_02'
CAST = {
    'hero': dict(body=M15, cloth=(150, 141, 120), shoes=M05, shoe_tint=(.62, .55, .50), head=M10, skin=(186, 138, 106), vest=(62, 54, 47), cowl='check', tex=2048),
    'elder_man': dict(body=M15, cloth=(196, 189, 174), head=M05, face=(M09, .75, 1.0), skin=(172, 124, 95), vest=(84, 80, 76), hat='turban', hat_col=(196, 190, 176), beard=True),
    'man_a': dict(body=M15, cloth=(158, 166, 172), shoes=B04, head=B02, skin=(184, 136, 104), hat='pakol', hat_col=(128, 100, 74), shawl='patu', shawl_col=(126, 100, 74)),
    'man_b': dict(body=M15, cloth=(121, 96, 74), head=M15, face=(M09, .60, .80), skin=(176, 128, 97), vest=(40, 41, 46), hat='cap'),
    'man_c': dict(body=M15, cloth=(186, 180, 166), shoes=B04, head=M15, face=(M09, .60, .80), skin=(178, 131, 100), vest=(38, 37, 40), hat='pakol', hat_col=(92, 90, 88), shawl='patu', shawl_col=(112, 104, 92), grey=.8, ring=True),      # Dalal, the broker
    'woman_a': dict(body=F06, cloth=(92, 106, 112), head=F06, face=(SF2, .75, 1.0), skin=(202, 156, 126), scarf=(205, 190, 160), trouser=(70, 66, 62)),
    'woman_b': dict(body=F06, cloth=(140, 38, 52), head=F06, face=(SF2, .62, .9), skin=(192, 144, 113), scarf=(46, 110, 84), pattern='embroidery', trouser=(226, 216, 198)),
    'woman_c': dict(body=F10, cloth=(62, 78, 122), head=F10, face=(SF2, .55, .9), skin=(188, 140, 108), pattern='floral'),
    'boy': dict(body=M15, cloth=(170, 178, 182), shoes=B04, head=C01, face=(M10, .35, .55), skin=(192, 144, 112), vest=(74, 58, 46), hat='cap', scale=.80, head_scale=1.14, hair_dark=True),
    'looter_a': dict(body=M15, cloth=(112, 98, 80), shoes=D01, head=M10, skin=(170, 122, 90), vest=(78, 64, 48), hat='woolcap', hat_col=(104, 78, 54), mask='browncheck'),
    'looter_b': dict(body=M07, cloth=None, shoes=D01, dark=.62, head=D01, face=(M09, .5, .8), skin=(176, 128, 96), mask='black', head_ref=(196, 140, 108)),
    'police': dict(body=P01, cloth=None, head=P01, face=(M09, .55, .8), skin=(180, 132, 100)),
}
