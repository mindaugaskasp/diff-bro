import { parentPort } from 'node:worker_threads'
import { answerWorkbooks } from '../../../Modules/Spreadsheet/index'

// A worker thread's entry: Electron cannot be imported from here.
if (parentPort) answerWorkbooks(parentPort)
