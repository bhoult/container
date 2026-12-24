import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
@model
def _ext_mats():
    m = Model('_ext_mats', 'test'); L = 'oak_light walnut plywood_birch pine_boards cedar_clad wood_deck butcher_block wood_black corten steel_galvanized steel_black steel_painted concrete_smooth stone_stack linen jute leather wicker ground_gravel ground_mud ground_moss rubber_black paint_satin plastic_black'.split()
    for i, n in enumerate(L): m.box(.95, .7, .05, 'lib_' + n, (i % 6) * 1.0, 3 - (i // 6) * .75, 0, b=.004, off=(0, 0), grain='x')
    return m
if __name__ == '__main__': run()
