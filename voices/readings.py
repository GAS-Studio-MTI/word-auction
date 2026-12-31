"""English spoken forms for the five auction books, without final punctuation."""

import re

# The renderer can pass either the original headword or its lowercase audio key.
_SPOKEN = {
    "abc": "A B C",
    "aids": "aids",
    "etc": "et cetera",
    "false": "false",
    "hiv": "H I V",
    "hrh": "H R H",
    "i": "I",
    "lb": "pound",
    "mastercard": "Master Card",
    "phd": "P H D",
    "polish": "polish",
    "sap": "sap",
    "vip": "V I P",
    "x-ray": "X ray",
    # Auditioned spellings for irregular pronunciations in the F1 voice.
    "aisle": "I'll",
    "an": "Anne",
    "asthma": "Azma",
    "ballet": "Ballay",
    "bass": "Bass",
    "bough": "Bao",
    "bury": "Berry",
    "cache": "Cash",
    "champagne": "Shampane",
    "choir": "Kwire",
    "cliche": "Cleeshay",
    "cliché": "Cleeshay",
    "climb": "Clime",
    "colonel": "Kernel",
    "comb": "Kome",
    "corps": "Core",
    "cough": "Cawf",
    "cupboard": "Cubberd",
    "debris": "Duh bree",
    "dough": "Doe",
    "draught": "Draft",
    "facade": "Fah sahd",
    "façade": "Fah sahd",
    "genre": "Zhonra",
    "gnaw": "Naw",
    "hymn": "Him",
    "in addition to": "In addition too",
    "indict": "Indite",
    "leukaemia": "Loo keemia",
    "leukemia": "Loo keemia",
    "naive": "Nye eve",
    "palm": "Pahm",
    "plough": "Plow",
    "plumber": "Plummer",
    "pneumonia": "New moania",
    "quay": "Key",
    "rendezvous": "Ronday voo",
    "salmon": "Sammon",
    "sew": "So",
    "solemn": "Sahlum",
    "sow": "So",
    "squirrel": "Squirl",
    "suite": "Sweet",
    "sword": "Sord",
    "tear": "Tier",
    "tomb": "Toom",
    "trough": "Troff",
    "us": "Uss",
    "wednesday": "Wenzday",
    "wreath": "Reeth",
    "yacht": "Yot",
}


def reading(word: str) -> str:
    """Keep complete phrases intact. The caller supplies the final full stop."""
    text = re.sub(r"\.{2,}|…+|[()（）]", " ", word)
    text = re.sub(r"\bsb\b\.?", "somebody", text, flags=re.IGNORECASE)
    text = re.sub(r"\bsth\b\.?", "something", text, flags=re.IGNORECASE)
    text = " ".join(text.split()).rstrip(".").strip()
    return _SPOKEN.get(text.lower(), text.replace("-", " "))
