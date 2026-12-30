"""Cuts the four pictures of every shape out with BiRefNet (MIT), brings them to one height and lays them down for job.py: cut_views.py <shapes.json> <folder with the pictures>"""
import json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
VIEWS = {'front': 'view00_azim000', 'left': 'view01_azim090', 'back': 'view02_azim180', 'right': 'view03_azim270'}


def matte():
    import torch
    from transformers import AutoModelForImageSegmentation
    model = AutoModelForImageSegmentation.from_pretrained('ZhengPeng7/BiRefNet', trust_remote_code=True).eval().float().cuda()
    mean, std = (torch.tensor(v).view(3, 1, 1) for v in ([.485, .456, .406], [.229, .224, .225]))

    def alpha(image):
        x = torch.from_numpy(np.array(image.resize((1024, 1024), Image.Resampling.BILINEAR))).permute(2, 0, 1) / 255
        with torch.no_grad():
            return (model(((x - mean) / std)[None].cuda())[-1].sigmoid()[0, 0].cpu().numpy() * 255).astype(np.uint8)
    return alpha


def edges(image):
    ys, xs = np.where(np.array(image.getchannel(3)) > 128)
    return xs.min(), xs.max(), ys.min(), ys.max()


def lay(shape, pictures, target, alpha):
    target.mkdir(parents=True, exist_ok=True)
    cut, tall = {}, None
    for name in VIEWS:
        image = Image.open(pictures / f'{shape[name]}.png').convert('RGB')
        image.putalpha(Image.fromarray(alpha(image)).resize(image.size, Image.Resampling.BICUBIC))
        box = edges(image)
        tall = tall or box[3] - box[2]
        by = tall / (box[3] - box[2])
        print(shape['name'], name, 'edges', *box, f'scaled by {by:.3f}', flush=True)
        image = image.resize((round(image.width * by), round(image.height * by)), Image.Resampling.LANCZOS)
        cut[name] = image, edges(image)
    half = round(max(tall, *(b[1] - b[0] for _, b in cut.values())) * 1.1 / 2)
    sheet = Image.new('RGB', (2048, 512), (200, 60, 160))
    for i, (name, (image, box)) in enumerate(cut.items()):
        x, y = (box[0] + box[1]) // 2, (box[2] + box[3]) // 2
        view = image.crop((x - half, y - half, x + half, y + half)).resize((1024, 1024), Image.Resampling.LANCZOS)
        view.save(target / f'{VIEWS[name]}.png')
        small = view.resize((512, 512))
        sheet.paste(small, (i * 512, 0), small)
    shutil.copy(HERE / 'transforms.json', target)
    return sheet


def main(alpha=None):
    alpha, tries = alpha or matte(), []
    for shape in json.loads(Path(sys.argv[1]).read_text())['shapes']:
        missing = [shape[v] for v in VIEWS if not (Path(sys.argv[2]) / f'{shape[v]}.png').exists()]
        if missing:
            print('STEP left out', shape['name'], 'because these pictures are missing:', *missing, flush=True)
            continue
        sheet = lay(shape, Path(sys.argv[2]), HERE / 'in' / shape['name'], alpha)
        out = HERE / 'box/out' / shape['name']
        out.mkdir(parents=True, exist_ok=True)
        sheet.save(out / 'sheet.jpg')
        tries += [f"{shape['name']}:{seed}" for seed in shape['seeds']]
    (HERE / 'tries').write_text(','.join(tries[:3]))
    print('STEP tries:', *tries[:3], flush=True)


if __name__ == '__main__':
    main()
