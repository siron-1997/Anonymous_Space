import os
import time
import psycopg2
from psycopg2 import OperationalError

def create_connection():
    conn = None
    while conn is None:
        try:
            conn = psycopg2.connect(
                database=os.environ['POSTGRES_DB'],
                user=os.environ['POSTGRES_USER'],
                password=os.environ['POSTGRES_PASSWORD'],
                host=os.environ['POSTGRES_HOST'],
                port=os.environ['POSTGRES_PORT'],
            )
            print("Database connection successful")
        except OperationalError as e:
            print(f"The error '{e}' occurred")
            print("Database connection unsuccessful. Retrying...")
            time.sleep(5)
    return conn

create_connection()