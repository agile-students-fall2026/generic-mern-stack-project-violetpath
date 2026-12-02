import mongoose from 'mongoose'
import dotenv from 'dotenv'
import fs from 'fs'
import FAQ from './models/FAQ.js'
import {connectDB} from './db.js'

dotenv.config({silent:true})
const populateFAQ = async () => {
    try {
        await connectDB()
        const faqs = JSON.parse(
            fs.readFileSync(
                new URL('./mock-data/faqs.json', import.meta.url),
                'utf-8'
            )

        )
        for (const faq of faqs) {
            const existing = await FAQ.findOne({
                question: faq.question,
            }).exec()
            if (existing) {
                console.log('FAQ data already exists')
                continue
                
            }
            await new FAQ({
                question: faq.question,
                answer: faq.answer,
            }).save()
        }
        const savedFAQs = await FAQ.find().exec()
        console.log('FAQ data saved successfully')
            console.log(savedFAQs)
    
    }
        catch(err) {
            console.error(`failed to save FAQ data: ${err.message}`)
                process.exitCode = 1
        }
        finally {
            await mongoose.connection.close()
        }
        }
        export default populateFAQ
