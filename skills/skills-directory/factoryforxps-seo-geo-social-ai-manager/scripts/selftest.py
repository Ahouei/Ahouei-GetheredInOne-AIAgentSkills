#!/usr/bin/env python3
"""Run the offline self-test suite:  python scripts/selftest.py"""
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def main():
    suite = unittest.TestLoader().discover(
        os.path.join(HERE, "tests"), pattern="test_*.py", top_level_dir=HERE
    )
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main())
