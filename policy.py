import json
import re

class InvalidEvidence(ValueError):
    pass

def token(p, key, pattern):
    value = p.get(key)
    if not isinstance(value, str) or len(value) > 128 or not re.fullmatch(pattern, value):
        raise InvalidEvidence(f"Invalid {key}.")
    return value

def choice(p, key, options):
    value = p.get(key)
    if not isinstance(value, str) or value not in options:
        raise InvalidEvidence(f"Invalid {key}.")
    return value

def integer(p, key, lower, upper):
    value = p.get(key)
    if type(value) is not int or not lower <= value <= upper:
        raise InvalidEvidence(f"{key} must be an integer between {lower} and {upper}.")
    return value

TITLE = "Dispatch Capacity Desk"
INTRO = "Reserve mass and cube against a synthetic delivery run. It holds temperature-chain mismatches and loads over either capacity."
RUNS={
"bike-east":(18,45,False),"van-west":(450,1800,False),"cold-van-north":(350,1200,True),
}
FIELDS=[
 {"name":"shipment","label":"Shipment ID","default":"BOX-1001"},
 {"name":"run","label":"Dispatch run","options":list(RUNS)},
 {"name":"mass","label":"Mass (kg)","kind":"number","default":5},
 {"name":"volume","label":"Volume (L)","kind":"number","default":12},
 {"name":"cold","label":"Storage","options":["ambient","chilled"]},
]
def decide(p, history):
    item=token(p,"shipment",r"BOX-[0-9]{4,8}")
    run=choice(p,"run",set(RUNS)); cold=choice(p,"cold",{"ambient","chilled"})
    mass=integer(p,"mass",1,500); volume=integer(p,"volume",1,5000)
    if any(r["shipment"]==item for r,o in history if o=="reserved"):
        return "hold","Shipment already has a reservation."
    max_mass,max_volume,has_cooling=RUNS[run]
    if cold=="chilled" and not has_cooling:
        return "hold","Chilled shipment requires an approved cold-chain run."
    active=[r for r,o in history if o=="reserved" and r["run"]==run]
    if mass+sum(r["mass"] for r in active)>max_mass or volume+sum(r["volume"] for r in active)>max_volume:
        return "hold","The remaining mass or cube capacity is insufficient."
    return "reserved",f"{item} reserved on {run} within both capacity limits."
