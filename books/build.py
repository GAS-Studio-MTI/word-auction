"""Rebuild from editable cards alone. No Excel files or network access required."""
import csv
from extract import HERE, COLUMNS, SHEETS, pack


def build():
    books = [(name, []) for _, name in SHEETS]
    with (HERE / 'cards.tsv').open('r', encoding='utf-8', newline='') as f:
        reader = csv.DictReader(f, delimiter='\t')
        if reader.fieldnames != ['book', 'idx', *COLUMNS, 'foil1', 'foil2']:
            raise ValueError('Unexpected cards.tsv header')
        for row in reader:
            b, i = int(row['book']), int(row['idx'])
            if not 0 <= b < len(books) or i != len(books[b][1]):
                raise ValueError(f'Invalid or reordered card ID at line {reader.line_num}')
            if None in row or not all(row[k] for k in ('word','meaning','pos','full')):
                raise ValueError(f'Incomplete card at line {reader.line_num}')
            if any(any(ch in row[k] for ch in '|\r\n') for k in COLUMNS):
                raise ValueError(f'Invalid card separator at line {reader.line_num}')
            row['picks'] = [int(row['foil1']), int(row['foil2'])]
            books[b][1].append(row)
    for name, cards in books:
        if not cards:
            raise ValueError(f'Empty deck {name}')
        for i, card in enumerate(cards):
            ids = [i, *card['picks']]
            if not all(0 <= j < len(cards) for j in ids):
                raise ValueError(f'Invalid distractor at {name} {i}')
            for field in ('word', 'meaning'):
                if len({cards[j][field].strip().casefold() for j in ids}) != 3:
                    raise ValueError(f'Duplicate {field} at {name} {i}')
        print(name, len(cards), 'cards,', sum(bool(c['example']) for c in cards), 'examples')
    (HERE.parent / 'books.js').write_text(pack(books), encoding='utf-8')


if __name__ == '__main__':
    build()
