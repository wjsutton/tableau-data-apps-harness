# National figures from outside the data file, as cited with their URLs in story/00_research.md (section 3), and one share worked from them.
import json

print(json.dumps({
    "F37": 17914,
    "F38": 27808,
    "F39": 9643,
    "F40": 59,
    "F41": 285,
    "F42": 2289,
    "F43": 9210,
    "F44": round(100 * 9210 / 520154, 1),
    # Coverage and lost elimination status: claims.json Q1 and Q2.
    "F46": 92.4,
    "F47": 95,
    "F48": 17,
    "F49": 50000,
}))
