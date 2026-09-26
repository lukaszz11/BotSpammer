from setuptools import setup, find_packages

setup(
    name="BotSpammer",
    version="0.1",
    packages=find_packages(),
    install_requires=[
        'requests',  # To sprawi, że requests zainstaluje się samo!
    ],
)
